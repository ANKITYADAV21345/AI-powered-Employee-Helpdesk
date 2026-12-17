const env = require('../config/env');
const { withTransaction } = require('../config/db');
const geminiClient = require('../ai/geminiClient');
const userRepo = require('../repositories/userRepo');
const workflowRepo = require('../repositories/workflowRepo');
const auditRepo = require('../repositories/auditRepo');
const { AppError } = require('../middleware/errorMiddleware');

const STANDARD_IT_ITEMS = new Set([
  'Standard IDE License',
  'VPN Access Renewal',
  'Cloud Dev Sandbox',
  'Figma Viewer Seat',
]);

function calculateDaysInclusive(startDate, endDate) {
  const start = new Date(startDate);
  const end = new Date(endDate);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) {
    throw new AppError('Invalid start or end date.', 400);
  }
  if (end < start) {
    throw new AppError('End date cannot be earlier than start date.', 400);
  }
  const diffMs = end.getTime() - start.getTime();
  return Math.floor(diffMs / (24 * 60 * 60 * 1000)) + 1;
}

async function generateWorkflowRecommendation({ workflowType, title, details, eligibilityPassed, exceptionReason }) {
  if (geminiClient.isConfigured()) {
    const prompt = [
      `Workflow Type: ${workflowType}`,
      `Request Title: ${title}`,
      `Details: ${JSON.stringify(details)}`,
      `Deterministic Eligibility Check Passed: ${eligibilityPassed}`,
      exceptionReason ? `Exception Reason: ${exceptionReason}` : 'No policy exceptions triggered.',
      `Write a concise 1-2 sentence operational recommendation for the reviewer or audit record.`,
    ].join('\n');

    const res = await geminiClient.generateText(
      prompt,
      'You are an HR & IT Operations workflow advisor. Backend rules govern approval; provide concise rationale.'
    );
    if (res.ok) {
      return { text: res.text, aiSource: 'gemini' };
    }
  }

  if (eligibilityPassed) {
    return {
      text: `Rule Engine Recommendation: Auto-approve. Request satisfies standard ${workflowType} threshold and eligibility checks.`,
      aiSource: 'fallback',
    };
  }
  return {
    text: `Rule Engine Recommendation: Route to HR/IT Admin review due to exception (${exceptionReason}).`,
    aiSource: 'fallback',
  };
}

async function submitWorkflow({ user, workflowType, payload }) {
  if (!['leave', 'reimbursement', 'it_provisioning'].includes(workflowType)) {
    throw new AppError('Unsupported workflow type.', 400);
  }

  const requestNumber = `WF-${Date.now().toString().slice(-6)}-${Math.floor(10 + Math.random() * 89)}`;
  const currentYear = new Date().getFullYear();

  let title = '';
  let details = {};
  let eligibilityPassed = false;
  let exceptionReason = null;

  if (workflowType === 'leave') {
    const leaveType = String(payload.leaveType || 'annual').toLowerCase();
    if (!['annual', 'sick', 'casual', 'parental'].includes(leaveType)) {
      throw new AppError('Invalid leaveType.', 400);
    }
    const days = calculateDaysInclusive(payload.startDate, payload.endDate);
    const balance = await userRepo.getLeaveBalance(user.id, currentYear);
    if (!balance) {
      throw new AppError('Leave balance record not initialized for current year.', 400);
    }

    const total = Number(balance[`${leaveType}_total`] || 0);
    const used = Number(balance[`${leaveType}_used`] || 0);
    const remaining = total - used;

    title = `${leaveType.toUpperCase()} Leave (${days} day${days > 1 ? 's' : ''})`;
    details = {
      leaveType,
      startDate: payload.startDate,
      endDate: payload.endDate,
      days,
      remainingBalanceBefore: remaining,
      reason: String(payload.reason || '').trim(),
    };

    if (remaining < days) {
      eligibilityPassed = false;
      exceptionReason = `Insufficient ${leaveType} leave balance (requested ${days} days, remaining ${remaining} days).`;
    } else if (days > env.workflows.autoApproveLeaveMaxDays) {
      eligibilityPassed = false;
      exceptionReason = `Requested duration (${days} days) exceeds auto-approval limit (${env.workflows.autoApproveLeaveMaxDays} days); requires human approval.`;
    } else {
      eligibilityPassed = true;
    }
  } else if (workflowType === 'reimbursement') {
    const amount = Number(payload.amount);
    if (!Number.isFinite(amount) || amount <= 0) {
      throw new AppError('Reimbursement amount must be greater than zero.', 400);
    }
    const category = String(payload.category || 'Travel').trim();
    title = `${category} Expense Claim ($${amount.toFixed(2)})`;
    details = {
      category,
      amount: Number(amount.toFixed(2)),
      expenseDate: payload.expenseDate || new Date().toISOString().slice(0, 10),
      merchant: String(payload.merchant || 'Vendor').trim(),
      notes: String(payload.notes || '').trim(),
    };

    if (amount > env.workflows.autoApproveReimbursementMaxUsd) {
      eligibilityPassed = false;
      exceptionReason = `Amount ($${amount.toFixed(2)}) exceeds auto-approval cap ($${env.workflows.autoApproveReimbursementMaxUsd}).`;
    } else if (!details.notes || details.notes.length < 5) {
      eligibilityPassed = false;
      exceptionReason = 'Missing itemized justification notes for expense verification.';
    } else {
      eligibilityPassed = true;
    }
  } else if (workflowType === 'it_provisioning') {
    const itemName = String(payload.itemName || '').trim();
    if (!itemName) {
      throw new AppError('Please specify the requested IT item or access.', 400);
    }
    const urgency = String(payload.urgency || 'normal').toLowerCase();
    title = `IT Provisioning: ${itemName}`;
    details = {
      itemName,
      urgency,
      justification: String(payload.justification || '').trim(),
      isStandardCatalog: STANDARD_IT_ITEMS.has(itemName),
    };

    if (STANDARD_IT_ITEMS.has(itemName) && urgency !== 'urgent') {
      eligibilityPassed = true;
    } else {
      eligibilityPassed = false;
      exceptionReason = STANDARD_IT_ITEMS.has(itemName)
        ? 'Urgent SLA override requested; requires IT/HR Admin sign-off.'
        : `Non-standard / elevated asset ("${itemName}") requires admin approval.`;
    }
  }

  const aiRec = await generateWorkflowRecommendation({
    workflowType,
    title,
    details,
    eligibilityPassed,
    exceptionReason,
  });

  const approvalMode = eligibilityPassed ? 'auto_approved' : 'human_review';
  const status = eligibilityPassed ? 'auto_approved' : 'pending_admin_approval';

  const workflowId = await withTransaction(async (conn) => {
    const id = await workflowRepo.createWorkflow(
      {
        requestNumber,
        userId: user.id,
        workflowType,
        title,
        details,
        eligibilityPassed,
        exceptionReason,
        aiRecommendation: aiRec.text,
        aiSource: aiRec.aiSource,
        approvalMode,
        status,
      },
      conn
    );

    if (status === 'auto_approved' && workflowType === 'leave') {
      await workflowRepo.deductLeaveBalance(
        {
          userId: user.id,
          year: currentYear,
          leaveType: details.leaveType,
          days: details.days,
        },
        conn
      );
    }

    await auditRepo.logAudit(
      {
        actorId: user.id,
        actorRole: user.role,
        action: status === 'auto_approved' ? 'WORKFLOW_AUTO_APPROVED' : 'WORKFLOW_QUEUED_FOR_APPROVAL',
        entityType: 'workflow_request',
        entityId: id,
        details: {
          requestNumber,
          workflowType,
          status,
          eligibilityPassed,
          exceptionReason,
        },
      },
      conn
    );

    return id;
  });

  const created = await workflowRepo.findWorkflowById(workflowId);
  const leaveBalance = await userRepo.getLeaveBalance(user.id, currentYear);
  return { workflow: created, leaveBalance };
}

async function listWorkflows({ user, workflowType, status }) {
  const scopedUserId = user.role === 'hr_admin' ? null : user.id;
  return workflowRepo.listWorkflows({
    userId: scopedUserId,
    workflowType: workflowType || null,
    status: status || null,
  });
}

async function decideWorkflow({ workflowId, decision, reviewNotes, actor }) {
  if (!['approved', 'rejected'].includes(decision)) {
    throw new AppError('Decision must be approved or rejected.', 400);
  }

  const currentYear = new Date().getFullYear();

  const updated = await withTransaction(async (conn) => {
    const wf = await workflowRepo.findWorkflowById(workflowId, conn);
    if (!wf) throw new AppError('Workflow request not found.', 404);
    if (wf.status !== 'pending_admin_approval') {
      throw new AppError(`Workflow is already finalized with status "${wf.status}".`, 409);
    }

    const details = typeof wf.details_json === 'string' ? JSON.parse(wf.details_json) : wf.details_json;

    if (decision === 'approved' && wf.workflow_type === 'leave') {
      const balance = await userRepo.getLeaveBalance(wf.user_id, currentYear, conn);
      const total = Number(balance?.[`${details.leaveType}_total`] || 0);
      const used = Number(balance?.[`${details.leaveType}_used`] || 0);
      const remaining = total - used;
      if (remaining < Number(details.days || 0)) {
        throw new AppError(
          `Cannot approve leave: remaining ${details.leaveType} balance (${remaining}d) is less than requested (${details.days}d).`,
          409
        );
      }

      await workflowRepo.deductLeaveBalance(
        {
          userId: wf.user_id,
          year: currentYear,
          leaveType: details.leaveType,
          days: Number(details.days),
        },
        conn
      );
    }

    await workflowRepo.updateWorkflowDecision(
      workflowId,
      {
        status: decision,
        reviewedBy: actor.id,
        reviewNotes: reviewNotes || '',
      },
      conn
    );

    await auditRepo.logAudit(
      {
        actorId: actor.id,
        actorRole: actor.role,
        action: decision === 'approved' ? 'WORKFLOW_ADMIN_APPROVED' : 'WORKFLOW_ADMIN_REJECTED',
        entityType: 'workflow_request',
        entityId: workflowId,
        details: {
          requestNumber: wf.request_number,
          workflowType: wf.workflow_type,
          employeeId: wf.user_id,
          reviewNotes: reviewNotes || null,
        },
      },
      conn
    );

    return workflowRepo.findWorkflowById(workflowId, conn);
  });

  return updated;
}

module.exports = {
  submitWorkflow,
  listWorkflows,
  decideWorkflow,
};
