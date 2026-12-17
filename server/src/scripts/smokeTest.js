/**
 * End-to-End API & MySQL Integration Verification Script for AcePeople AI.
 * Usage: node src/scripts/smokeTest.js (with server running or starts its own ephemeral test server)
 */
const assert = require('assert');
const http = require('http');
const app = require('../app');
const { pool } = require('../config/db');

function buildMinimalPdfBuffer(textContent) {
  const escaped = textContent.replace(/\\/g, '\\\\').replace(/\(/g, '\\(').replace(/\)/g, '\\)');
  const stream = `BT\n/F1 12 Tf\n72 720 Td\n(${escaped}) Tj\nET`;
  const objects = [
    '1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj',
    '2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj',
    '3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>\nendobj',
    `4 0 obj\n<< /Length ${Buffer.byteLength(stream, 'utf8')} >>\nstream\n${stream}\nendstream\nendobj`,
    '5 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj',
  ];

  let pdf = '%PDF-1.4\n';
  const offsets = [0];
  for (const obj of objects) {
    offsets.push(Buffer.byteLength(pdf, 'utf8'));
    pdf += `${obj}\n`;
  }
  const xrefStart = Buffer.byteLength(pdf, 'utf8');
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  for (let i = 1; i <= objects.length; i += 1) {
    pdf += `${String(offsets[i]).padStart(10, '0')} 00000 n \n`;
  }
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefStart}\n%%EOF`;
  return Buffer.from(pdf, 'utf8');
}

async function run() {
  const server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();
  const baseUrl = `http://127.0.0.1:${port}/api`;

  async function req(path, { method = 'GET', token = null, body = null, formData = null } = {}) {
    const headers = {};
    if (token) headers.Authorization = `Bearer ${token}`;
    let fetchBody = undefined;
    if (formData) {
      fetchBody = formData;
    } else if (body !== null) {
      headers['Content-Type'] = 'application/json';
      fetchBody = JSON.stringify(body);
    }
    const res = await fetch(`${baseUrl}${path}`, { method, headers, body: fetchBody });
    const data = await res.json().catch(() => ({}));
    return { status: res.status, data };
  }

  try {
    console.log('1. Checking /api/health...');
    const health = await req('/health');
    assert.strictEqual(health.status, 200);
    assert.strictEqual(health.data.database.status, 'connected');

    console.log('2. Authenticating Employee & HR Admin + Verifying RBAC...');
    const empLogin = await req('/auth/login', {
      method: 'POST',
      body: { email: 'aarav.patel@acepeople.demo', password: 'Employee@123' },
    });
    assert.strictEqual(empLogin.status, 200);
    const empToken = empLogin.data.token;

    const adminLogin = await req('/auth/login', {
      method: 'POST',
      body: { email: 'hr.admin@acepeople.demo', password: 'Admin@123' },
    });
    assert.strictEqual(adminLogin.status, 200);
    const adminToken = adminLogin.data.token;

    const rbacCheck = await req('/analytics/people-intelligence', { token: empToken });
    assert.strictEqual(rbacCheck.status, 403, 'Employee must be blocked from admin analytics');

    console.log('3. Testing AcePilot Grounded RAG + Trace...');
    const groundedAsk = await req('/copilot/ask', {
      method: 'POST',
      token: empToken,
      body: { question: 'How many annual leave days do employees get and when is leave auto-approved?' },
    });
    assert.strictEqual(groundedAsk.status, 201);
    assert.ok(groundedAsk.data.assistantMessage.citations_json);
    assert.ok(groundedAsk.data.assistantMessage.rag_trace_json);
    assert.strictEqual(groundedAsk.data.knowledgeGapId, null);
    console.log(
      `   -> Mode: ${groundedAsk.data.assistantMessage.response_mode}, Retrieval: ${groundedAsk.data.assistantMessage.retrieval_mode}, Latency: ${groundedAsk.data.assistantMessage.latency_ms}ms`
    );

    console.log('4. Testing People Intelligence Loop (Gap -> Draft -> Publish -> Grounded Re-ask)...');
    const uniqueQuery = 'What is the fictional pet bereavement leave and relocation allowance policy?';
    const gapAsk = await req('/copilot/ask', {
      method: 'POST',
      token: empToken,
      body: { question: uniqueQuery },
    });
    assert.strictEqual(gapAsk.status, 201);
    const gapId = gapAsk.data.knowledgeGapId;
    assert.ok(gapId, 'Low-confidence query should create a knowledge gap');

    const draftRes = await req(`/knowledge-gaps/${gapId}/draft`, {
      method: 'POST',
      token: adminToken,
      body: { category: 'Leave & Attendance' },
    });
    assert.strictEqual(draftRes.status, 200);

    const publishRes = await req(`/knowledge-gaps/${gapId}/resolve`, {
      method: 'POST',
      token: adminToken,
      body: {
        title: 'Fictional Demo: Pet Bereavement & Relocation Allowance Policy',
        category: 'Leave & Attendance',
        content:
          '## 1. Pet Bereavement Leave\nEmployees receive 2 paid days of pet bereavement leave.\n\n## 2. Relocation Allowance\nEligible transferring employees receive up to $1,500 relocation allowance with manager approval.',
      },
    });
    assert.strictEqual(publishRes.status, 200);
    assert.strictEqual(publishRes.data.status, 'resolved');

    const reAsk = await req('/copilot/ask', {
      method: 'POST',
      token: empToken,
      body: { question: uniqueQuery },
    });
    assert.strictEqual(reAsk.status, 201);
    assert.strictEqual(reAsk.data.knowledgeGapId, null, 'Re-asking after publishing must answer without creating a gap');

    console.log('5. Testing PDF Knowledge Ingestion Pipeline...');
    const pdfBuffer = buildMinimalPdfBuffer(
      'Fictional Demo Ergonomic Desk Stipend Policy: All hybrid employees may claim up to 200 USD per year for monitor risers and ergonomic keyboards.'
    );
    const fd = new FormData();
    fd.append('pdf', new Blob([pdfBuffer], { type: 'application/pdf' }), 'ergonomic-stipend.pdf');
    fd.append('title', 'Fictional Demo: Ergonomic Desk Stipend PDF');
    fd.append('category', 'Workplace & Compliance');
    const pdfUpload = await req('/knowledge/upload-pdf', {
      method: 'POST',
      token: adminToken,
      formData: fd,
    });
    if (pdfUpload.status !== 201) {
      console.error('   PDF upload failed response:', pdfUpload);
    }
    assert.strictEqual(pdfUpload.status, 201);
    assert.ok(pdfUpload.data.chunks.length >= 1);

    console.log('6. Testing AI Smart Ticket Intelligence & Admin Status Update...');
    const tktCreate = await req('/tickets', {
      method: 'POST',
      token: empToken,
      body: {
        subject: 'Urgent: Locked out of VPN and MFA token failed',
        description: 'Cannot connect to corporate VPN before deployment, very frustrated!',
      },
    });
    assert.strictEqual(tktCreate.status, 201);
    const tktId = tktCreate.data.ticket.id;
    assert.ok(tktCreate.data.ticket.ai_summary);

    const tktUpdate = await req(`/tickets/${tktId}`, {
      method: 'PATCH',
      token: adminToken,
      body: { status: 'resolved', resolutionNote: 'Reset MFA seed and verified VPN login.' },
    });
    assert.strictEqual(tktUpdate.status, 200);
    assert.strictEqual(tktUpdate.data.ticket.status, 'resolved');

    console.log('7. Testing Autonomous Workflow Engine (Auto-Approve + Exception + Admin Approval)...');
    const autoWf = await req('/workflows', {
      method: 'POST',
      token: empToken,
      body: {
        workflowType: 'leave',
        payload: { leaveType: 'casual', startDate: '2026-12-28', endDate: '2026-12-28', reason: 'Personal errand' },
      },
    });
    assert.strictEqual(autoWf.status, 201);
    assert.strictEqual(autoWf.data.workflow.status, 'auto_approved');

    const excWf = await req('/workflows', {
      method: 'POST',
      token: empToken,
      body: {
        workflowType: 'reimbursement',
        payload: { category: 'Equipment', amount: 340, expenseDate: '2026-12-16', merchant: 'DeskCo', notes: 'Standing desk frame' },
      },
    });
    assert.strictEqual(excWf.status, 201);
    assert.strictEqual(excWf.data.workflow.status, 'pending_admin_approval');

    const adminDecide = await req(`/workflows/${excWf.data.workflow.id}/decision`, {
      method: 'PATCH',
      token: adminToken,
      body: { decision: 'approved', reviewNotes: 'Approved within annual ergonomic budget' },
    });
    assert.strictEqual(adminDecide.status, 200);
    assert.strictEqual(adminDecide.data.workflow.status, 'approved');

    console.log('8. Testing MyGrowth Skill Scoring, Roadmap Generation & Milestone Toggle...');
    const growthInit = await req('/growth', { token: empToken });
    assert.strictEqual(growthInit.status, 200);
    const aiRole = growthInit.data.roles.find((r) => r.slug === 'ai-platform-engineer');
    const roadmapRes = await req('/growth/roadmap', {
      method: 'POST',
      token: empToken,
      body: {
        targetRoleId: aiRole.id,
        skills: [
          { skillName: 'Node.js & REST APIs', proficiencyLevel: 4, yearsExperience: 2 },
          { skillName: 'MySQL Persistence', proficiencyLevel: 3, yearsExperience: 1.5 },
        ],
      },
    });
    assert.strictEqual(roadmapRes.status, 201);
    const firstMilestone = roadmapRes.data.latestRoadmap.milestones[0];
    const milestonePatch = await req(`/growth/milestones/${firstMilestone.id}`, {
      method: 'PATCH',
      token: empToken,
      body: { status: 'completed' },
    });
    assert.strictEqual(milestonePatch.status, 200);

    console.log('9. Testing Dynamic People Intelligence Analytics & Audit Logs...');
    const analytics = await req('/analytics/people-intelligence', { token: adminToken });
    assert.strictEqual(analytics.status, 200);
    assert.ok(analytics.data.kpis.totalEmployees >= 6);
    assert.ok(analytics.data.kpis.resolvedKnowledgeGaps >= 1);

    const audits = await req('/analytics/audit-logs?limit=20', { token: adminToken });
    assert.strictEqual(audits.status, 200);
    assert.ok(audits.data.logs.length > 5);

    console.log('\nALL E2E SMOKE TESTS PASSED SUCCESSFULLY!');
  } finally {
    await new Promise((resolve) => server.close(resolve));
    await pool.end();
  }
}

run().catch((err) => {
  console.error('SMOKE TEST FAILED:', err);
  process.exit(1);
});
