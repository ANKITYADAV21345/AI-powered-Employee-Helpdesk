const bcrypt = require('bcryptjs');
const { pool, withTransaction } = require('../config/db');
const { cleanExtractedText, chunkDocumentText } = require('../ai/textProcessing');
const geminiClient = require('../ai/geminiClient');

const FICTIONAL_POLICIES = [
  {
    title: 'Fictional Demo: Hybrid Work & Time-Off Policy 2026',
    category: 'Leave & Attendance',
    content: `## 1. Hybrid Work Schedule
Employees in hybrid hubs work onsite 3 days per week (Tuesday, Wednesday, Thursday) and may work remotely on Mondays and Fridays. Core collaboration hours are 10:30 AM to 4:00 PM local time.

## 2. Annual, Sick & Casual Leave Entitlements
Full-time employees at AcePeople Demo Org receive 18 Annual Leave days, 10 Sick Leave days, 6 Casual Leave days, and 60 Parental Leave days per calendar year.

## 3. Autonomous Leave Approval Rules
Leave requests of up to 3 consecutive days with sufficient balance are automatically approved by the AcePeople Workflow Engine. Requests exceeding 3 consecutive days or exceeding available balance are routed to People Operations for human review.`,
  },
  {
    title: 'Fictional Demo: Travel & Expense Reimbursement Policy',
    category: 'Payroll & Benefits',
    content: `## 1. Eligible Business Expenses
Approved categories include Travel (flights, rail, cab), Client or Team Meals, Ergonomic Home-Office Equipment, and Job-Related Learning Materials.

## 2. Auto-Approval Threshold
Expense claims up to $250 USD with itemized justification notes are auto-approved within seconds. Claims above $250 USD require Finance & HR review before payout in the next payroll cycle.

## 3. Submission Window
All claims must be submitted within 30 calendar days of the expense date with merchant details.`,
  },
  {
    title: 'Fictional Demo: IT Security, VPN & Provisioning Standard',
    category: 'IT & Access',
    content: `## 1. Standard Software Provisioning
Standard catalog tools—including Standard IDE License, VPN Access Renewal, Cloud Dev Sandbox, and Figma Viewer Seat—are auto-approved for active employees under normal priority.

## 2. Hardware & Elevated Access
Laptop upgrades, production database access, and admin workstation privileges require security justification and IT/HR Admin approval.

## 3. Password & MFA Policy
All corporate SSO accounts require hardware or authenticator-app MFA. Locked accounts or VPN certificate resets should be filed under IT & Access tickets for 6-hour urgent SLA handling.`,
  },
  {
    title: 'Fictional Demo: Internal Mobility & Learning Stipend Policy',
    category: 'Career & Learning',
    content: `## 1. Annual Learning Budget
Every full-time employee receives a fictional $1,200 USD annual learning stipend for courses, technical certifications, and workshops aligned with their MyGrowth career roadmap.

## 2. Internal Career Progression
Employees can evaluate skill readiness against internal career roles in MyGrowth at any time. Quarterly development check-ins review completed learning milestones and internal role transitions.`,
  },
];

async function seed() {
  const currentYear = new Date().getFullYear();
  const adminHash = await bcrypt.hash('Admin@123', 10);
  const empHash = await bcrypt.hash('Employee@123', 10);

  await withTransaction(async (conn) => {
    // Clear existing rows cleanly in dependency order
    await conn.execute('SET FOREIGN_KEY_CHECKS = 0');
    const tables = [
      'audit_logs', 'learning_milestones', 'learning_roadmaps', 'employee_skills',
      'role_requirements', 'career_roles', 'workflow_requests', 'ticket_comments',
      'tickets', 'ai_feedback', 'chat_messages', 'knowledge_gaps', 'conversations',
      'knowledge_chunks', 'knowledge_documents', 'employee_leave_balances', 'users', 'departments',
    ];
    for (const t of tables) {
      await conn.execute(`TRUNCATE TABLE ${t}`);
    }
    await conn.execute('SET FOREIGN_KEY_CHECKS = 1');

    // 1. Departments
    const deptData = [
      ['Engineering', 'ENG', 'Vikram Rao', 16],
      ['People Operations', 'HR', 'Ananya Sharma', 24],
      ['IT Operations', 'IT', 'Rohan Verma', 12],
      ['Finance & Payroll', 'FIN', 'Kabir Nair', 24],
      ['Workplace Ops', 'WPO', 'Neha Desai', 24],
      ['Learning & Development', 'LND', 'Diya Kulkarni', 36],
    ];
    const deptIds = {};
    for (const [name, code, lead, sla] of deptData) {
      const [res] = await conn.execute(
        `INSERT INTO departments (name, code, lead_name, sla_target_hours) VALUES (?, ?, ?, ?)`,
        [name, code, lead, sla]
      );
      deptIds[name] = res.insertId;
    }

    // 2. Users (Fictional)
    const usersData = [
      ['ACE-1001', 'Ananya Sharma', 'hr.admin@acepeople.demo', adminHash, 'hr_admin', deptIds['People Operations'], 'VP of People Operations', 'Bengaluru (Hybrid)', 'Executive Board', '2023-02-15'],
      ['ACE-1002', 'Aarav Patel', 'aarav.patel@acepeople.demo', empHash, 'employee', deptIds['Engineering'], 'Software Engineer II', 'Bengaluru (Hybrid)', 'Vikram Rao', '2024-06-10'],
      ['ACE-1003', 'Meera Iyer', 'meera.iyer@acepeople.demo', empHash, 'employee', deptIds['Engineering'], 'Product Data Analyst', 'Hyderabad (Hybrid)', 'Vikram Rao', '2024-08-19'],
      ['ACE-1004', 'Rohan Verma', 'rohan.verma@acepeople.demo', empHash, 'employee', deptIds['IT Operations'], 'IT Support Specialist', 'Bengaluru (Onsite)', 'Ananya Sharma', '2023-11-01'],
      ['ACE-1005', 'Kabir Nair', 'kabir.nair@acepeople.demo', empHash, 'employee', deptIds['Finance & Payroll'], 'Payroll & Finance Associate', 'Mumbai (Hybrid)', 'Ananya Sharma', '2024-01-22'],
      ['ACE-1006', 'Diya Kulkarni', 'diya.kulkarni@acepeople.demo', empHash, 'employee', deptIds['Learning & Development'], 'L&D Program Coordinator', 'Pune (Remote)', 'Ananya Sharma', '2024-09-02'],
    ];

    const userIds = {};
    for (const u of usersData) {
      const [res] = await conn.execute(
        `INSERT INTO users
          (employee_code, full_name, email, password_hash, role, department_id, job_title, location, manager_name, joined_date)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        u
      );
      userIds[u[2]] = res.insertId;

      await conn.execute(
        `INSERT INTO employee_leave_balances
          (user_id, leave_year, annual_total, annual_used, sick_total, sick_used, casual_total, casual_used)
         VALUES (?, ?, 18.0, 2.0, 10.0, 1.0, 6.0, 1.0)`,
        [res.insertId, currentYear]
      );
    }

    const adminId = userIds['hr.admin@acepeople.demo'];
    const aaravId = userIds['aarav.patel@acepeople.demo'];
    const meeraId = userIds['meera.iyer@acepeople.demo'];

    // 3. Published Knowledge Policies & Chunks
    for (const pol of FICTIONAL_POLICIES) {
      const cleaned = cleanExtractedText(pol.content);
      const chunks = chunkDocumentText(cleaned, { maxChars: 700, overlapChars: 100 });
      let embeddedCount = 0;

      const preparedChunks = [];
      for (const ch of chunks) {
        let embedding = null;
        let model = null;
        let status = 'keyword_only';
        if (geminiClient.isConfigured()) {
          const emb = await geminiClient.embedText(`${ch.sectionHeading}\n${ch.content}`);
          if (emb.ok) {
            embedding = JSON.stringify(emb.embedding);
            model = emb.model;
            status = 'embedded';
            embeddedCount += 1;
          }
        }
        preparedChunks.push({ ...ch, embedding, model, status });
      }

      const retrievalMode = embeddedCount > 0 ? 'embedding' : 'keyword_fallback';
      const ingestionStatus = embeddedCount > 0 ? 'published' : 'published_keyword_only';

      const [docRes] = await conn.execute(
        `INSERT INTO knowledge_documents
          (title, category, source_type, raw_text, cleaned_text, chunk_count, ingestion_status,
           retrieval_mode, status, uploaded_by, published_at)
         VALUES (?, ?, 'manual', ?, ?, ?, ?, ?, 'published', ?, NOW())`,
        [pol.title, pol.category, pol.content, cleaned, preparedChunks.length, ingestionStatus, retrievalMode, adminId]
      );

      for (const ch of preparedChunks) {
        await conn.execute(
          `INSERT INTO knowledge_chunks
            (document_id, chunk_index, section_heading, content, keywords_json, char_count,
             token_estimate, embedding_json, embedding_model, embedding_status)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            docRes.insertId,
            ch.chunkIndex,
            ch.sectionHeading,
            ch.content,
            JSON.stringify(ch.keywords),
            ch.charCount,
            ch.tokenEstimate,
            ch.embedding,
            ch.model,
            ch.status,
          ]
        );
      }
    }

    // 4. Career Roles & Requirements (MyGrowth)
    const roles = [
      {
        slug: 'senior-fullstack-engineer',
        title: 'Senior Full-Stack Engineer',
        dept: deptIds['Engineering'],
        level: 'L4 Senior',
        summary: 'Designs scalable React & Node.js applications, resilient MySQL schemas, and CI/CD delivery pipelines.',
        reqs: [
          ['React.js', 'Frontend', 4, 1.5, 'Internal Frontend Architecture Guild & Hooks Workshop'],
          ['Node.js & Express', 'Backend', 4, 1.5, 'Production Express APIs & Middleware Patterns Lab'],
          ['MySQL & Transactions', 'Database', 4, 1.4, 'Relational Schema Tuning & InnoDB Transactions Course'],
          ['System Design', 'Architecture', 4, 1.5, 'Distributed Caching & Service Boundaries Study Group'],
          ['Automated Testing', 'Quality', 3, 1.1, 'Integration Testing & API Contract Verification Guide'],
          ['Cloud Deployment', 'DevOps', 3, 1.0, 'Render & Managed MySQL Operations Playbook'],
        ],
      },
      {
        slug: 'ai-platform-engineer',
        title: 'AI Platform Engineer',
        dept: deptIds['Engineering'],
        level: 'L4 Senior',
        summary: 'Builds production LLM integrations, RAG pipelines, evaluation harnesses, and deterministic fallback layers.',
        reqs: [
          ['Node.js & REST APIs', 'Backend', 4, 1.3, 'Async Service Design for AI Pipelines'],
          ['Gemini & Prompt Engineering', 'AI/LLM', 4, 1.6, 'Structured JSON Prompting & Guardrails Track'],
          ['RAG & Retrieval Design', 'AI/LLM', 4, 1.6, 'Chunking, Vector Cosine & Hybrid Keyword Retrieval Lab'],
          ['MySQL Persistence', 'Database', 3, 1.1, 'Indexing & Trace Storage in MySQL 8'],
          ['AI Fallback & Reliability', 'Reliability', 4, 1.3, 'Graceful Degradation & Confidence Calibration Workshop'],
        ],
      },
      {
        slug: 'people-analytics-lead',
        title: 'People Analytics Lead',
        dept: deptIds['People Operations'],
        level: 'L4 Lead',
        summary: 'Transforms HRIS, ticket SLA, and skill development data into actionable workforce intelligence.',
        reqs: [
          ['SQL & Data Modeling', 'Data', 4, 1.6, 'Advanced SQL Aggregations & Cohort Analysis'],
          ['People Metrics & SLA Design', 'HR Ops', 4, 1.5, 'Workforce KPIs & SLA Governance Framework'],
          ['Data Visualization (Recharts)', 'Analytics', 4, 1.2, 'Executive Dashboard Storytelling Workshop'],
          ['Stakeholder Communication', 'Leadership', 4, 1.2, 'Presenting People Insights to Leadership'],
        ],
      },
      {
        slug: 'it-operations-lead',
        title: 'IT Operations Lead',
        dept: deptIds['IT Operations'],
        level: 'L3 Lead',
        summary: 'Oversees corporate SSO, endpoint security, autonomous IT provisioning, and incident SLA compliance.',
        reqs: [
          ['SSO & Identity Management', 'Security', 4, 1.5, 'Zero-Trust MFA & Okta/OIDC Deep Dive'],
          ['Endpoint & MDM Operations', 'Infrastructure', 4, 1.3, 'Fleet Laptop Provisioning & Compliance Automation'],
          ['Incident Triage & SLAs', 'Operations', 4, 1.3, 'High-Velocity IT Helpdesk Triage Playbook'],
          ['Workflow Automation', 'Engineering', 3, 1.1, 'Self-Service Provisioning Rule Engines'],
        ],
      },
    ];

    const roleIds = {};
    for (const r of roles) {
      const [res] = await conn.execute(
        `INSERT INTO career_roles (slug, title, department_id, level, summary) VALUES (?, ?, ?, ?, ?)`,
        [r.slug, r.title, r.dept, r.level, r.summary]
      );
      roleIds[r.slug] = res.insertId;

      for (const [skill, cat, lvl, weight, resource] of r.reqs) {
        await conn.execute(
          `INSERT INTO role_requirements (role_id, skill_name, category, required_level, weight, recommended_resource)
           VALUES (?, ?, ?, ?, ?, ?)`,
          [res.insertId, skill, cat, lvl, weight, resource]
        );
      }
    }

    // Seed Aarav's current skills & active roadmap
    const aaravSkills = [
      ['React.js', 4, 2.5],
      ['Node.js & Express', 3, 2.0],
      ['MySQL & Transactions', 3, 1.5],
      ['Automated Testing', 2, 1.0],
    ];
    for (const [sk, lvl, yrs] of aaravSkills) {
      await conn.execute(
        `INSERT INTO employee_skills (user_id, skill_name, proficiency_level, years_experience) VALUES (?, ?, ?, ?)`,
        [aaravId, sk, lvl, yrs]
      );
    }

    const [rmRes] = await conn.execute(
      `INSERT INTO learning_roadmaps
        (user_id, target_role_id, coverage_score, matched_count, partial_count, missing_count, ai_explanation, ai_source)
       VALUES (?, ?, 55.63, 1, 3, 2, ?, 'fallback')`,
      [
        aaravId,
        roleIds['senior-fullstack-engineer'],
        'Deterministic Career Evaluation: Aarav Patel currently meets 55.63% of the weighted competency bar for Senior Full-Stack Engineer. Strong foundation in React.js; focus next on System Design, Cloud Deployment, and advancing MySQL Transactions.',
      ]
    );

    const sampleMilestones = [
      ['System Design', 'Master Core System Design for Senior Full-Stack Engineer', 'Close foundational gap (Target Level 4/5). Complete: Distributed Caching & Service Boundaries Study Group.', 'project', 16, 1, 'in_progress'],
      ['Cloud Deployment', 'Master Core Cloud Deployment for Senior Full-Stack Engineer', 'Close foundational gap (Target Level 3/5). Complete: Render & Managed MySQL Operations Playbook.', 'course', 12, 2, 'pending'],
      ['Node.js & Express', 'Level Up Node.js & Express (3 -> 4)', 'Advance applied proficiency from Level 3 to Level 4. Complete: Production Express APIs & Middleware Patterns Lab.', 'mentorship', 8, 3, 'completed'],
      ['MySQL & Transactions', 'Level Up MySQL & Transactions (3 -> 4)', 'Advance applied proficiency from Level 3 to Level 4. Complete: Relational Schema Tuning & InnoDB Transactions Course.', 'mentorship', 8, 4, 'pending'],
    ];
    for (const m of sampleMilestones) {
      await conn.execute(
        `INSERT INTO learning_milestones
          (roadmap_id, skill_name, title, description, resource_type, estimated_hours, priority_order, status, completed_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [rmRes.insertId, m[0], m[1], m[2], m[3], m[4], m[5], m[6], m[6] === 'completed' ? new Date() : null]
      );
    }

    // 5. Seed Tickets
    const now = Date.now();
    const ticketsSeed = [
      ['TKT-260101', aaravId, 'VPN certificate expires tomorrow morning', 'My corporate VPN client shows certificate expiry in 18 hours and I work remotely on Friday.', 'IT & Access', 'high', 'urgent', deptIds['IT Operations'], userIds['rohan.verma@acepeople.demo'], 'VPN certificate nearing expiration affecting remote work.', 'Issue new VPN certificate bundle via MDM and confirm reconnection.', 'fallback', 0.84, 'in_progress', new Date(now + 6 * 3600 * 1000), null],
      ['TKT-260102', meeraId, 'Payroll tax deduction breakdown question', 'Could Finance clarify the professional tax line item on last month payslip?', 'Payroll & Benefits', 'low', 'neutral', deptIds['Finance & Payroll'], userIds['kabir.nair@acepeople.demo'], 'Employee requesting clarification on payslip tax line item.', 'Share itemized payroll tax summary and deduction schedule.', 'fallback', 0.82, 'resolved', new Date(now + 48 * 3600 * 1000), new Date(now - 3600 * 1000)],
      ['TKT-260103', aaravId, 'External monitor flickering on USB-C dock', 'My desk dock drops DisplayPort signal every 10 minutes. Frustrated because it interrupts code reviews.', 'Hardware & Equipment', 'high', 'frustrated', deptIds['IT Operations'], userIds['rohan.verma@acepeople.demo'], 'Faulty USB-C dock causing display dropouts during work.', 'Replace USB-C dock from Bengaluru IT locker and test cable.', 'fallback', 0.88, 'open', new Date(now + 8 * 3600 * 1000), null],
    ];
    for (const t of ticketsSeed) {
      await conn.execute(
        `INSERT INTO tickets
          (ticket_number, user_id, subject, description, category, priority, sentiment, department_id,
           assigned_to, ai_summary, ai_suggested_resolution, ai_source, ai_confidence, status, sla_due_at, resolved_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        t
      );
    }

    // 6. Seed Autonomous Workflows (Mix of auto_approved and pending_admin_approval)
    const workflowsSeed = [
      ['WF-260201', aaravId, 'leave', 'ANNUAL Leave (2 days)', JSON.stringify({ leaveType: 'annual', startDate: '2026-12-22', endDate: '2026-12-23', days: 2, reason: 'Family travel' }), 1, null, 'Rule Engine Recommendation: Auto-approve. Request satisfies standard leave threshold.', 'fallback', 'auto_approved', 'auto_approved', null, null, new Date()],
      ['WF-260202', meeraId, 'reimbursement', 'Learning Expense Claim ($145.00)', JSON.stringify({ category: 'Learning', amount: 145, expenseDate: '2026-12-10', merchant: 'Cloud Academy', notes: 'SQL Analytics specialization course' }), 1, null, 'Rule Engine Recommendation: Auto-approve. Under $250 limit with itemized notes.', 'fallback', 'auto_approved', 'auto_approved', null, null, new Date()],
      ['WF-260203', aaravId, 'reimbursement', 'Equipment Expense Claim ($420.00)', JSON.stringify({ category: 'Equipment', amount: 420, expenseDate: '2026-12-12', merchant: 'ErgoDesk Store', notes: 'Adjustable ergonomic chair for home workstation' }), 0, 'Amount ($420.00) exceeds auto-approval cap ($250).', 'Rule Engine Recommendation: Route to HR/Finance Admin review due to amount over $250 cap.', 'fallback', 'human_review', 'pending_admin_approval', null, null, null],
      ['WF-260204', meeraId, 'it_provisioning', 'IT Provisioning: Laptop Upgrade (32GB RAM)', JSON.stringify({ itemName: 'Laptop Upgrade (32GB RAM)', urgency: 'normal', justification: 'Running large SQL & local analytics containers', isStandardCatalog: false }), 0, 'Non-standard / elevated asset ("Laptop Upgrade (32GB RAM)") requires admin approval.', 'Rule Engine Recommendation: Route to IT/HR Admin for hardware inventory check.', 'fallback', 'human_review', 'pending_admin_approval', null, null, null],
    ];
    for (const wf of workflowsSeed) {
      await conn.execute(
        `INSERT INTO workflow_requests
          (request_number, user_id, workflow_type, title, details_json, eligibility_passed, exception_reason,
           ai_recommendation, ai_source, approval_mode, status, reviewed_by, review_notes, reviewed_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        wf
      );
    }

    // 7. Seed one Open Knowledge Gap so Admin immediately sees People Intelligence Loop in action
    await conn.execute(
      `INSERT INTO knowledge_gaps
        (question_text, normalized_topic, detected_intent, asked_by, top_similarity, occurrence_count, status)
       VALUES (?, ?, 'leave_inquiry', ?, 0.1400, 2, 'open')`,
      [
        'What is our policy on taking an unpaid 4-week sabbatical after 2 years of tenure?',
        'unpaid sabbatical tenure',
        aaravId,
      ]
    );

    // 8. Seed initial Audit Logs
    await conn.execute(
      `INSERT INTO audit_logs (actor_id, actor_role, action, entity_type, entity_id, details_json)
       VALUES (?, 'hr_admin', 'SEED_DATABASE_INITIALIZED', 'system', '1', ?)`,
      [adminId, JSON.stringify({ note: 'Seeded fictional AcePeople demo workspace' })]
    );
  });

  console.log('[DB Seed] Fictional AcePeople demo data seeded successfully.');
  console.log('  Admin Login    : hr.admin@acepeople.demo / Admin@123');
  console.log('  Employee Login : aarav.patel@acepeople.demo / Employee@123');
}

seed()
  .then(async () => {
    await pool.end();
    process.exit(0);
  })
  .catch(async (err) => {
    console.error('[DB Seed] Failed:', err);
    await pool.end();
    process.exit(1);
  });
