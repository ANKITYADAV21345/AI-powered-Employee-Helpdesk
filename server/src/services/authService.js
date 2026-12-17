const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const env = require('../config/env');
const { withTransaction, query } = require('../config/db');
const userRepo = require('../repositories/userRepo');
const auditRepo = require('../repositories/auditRepo');
const { AppError } = require('../middleware/errorMiddleware');

function signToken(user) {
  return jwt.sign(
    { sub: user.id, role: user.role, email: user.email },
    env.jwt.secret,
    { expiresIn: env.jwt.expiresIn }
  );
}

async function login({ email, password }) {
  const userRecord = await userRepo.findByEmail(String(email).trim().toLowerCase());
  if (!userRecord || !userRecord.is_active) {
    throw new AppError('Invalid email or password.', 401);
  }

  const valid = await bcrypt.compare(password, userRecord.password_hash);
  if (!valid) {
    throw new AppError('Invalid email or password.', 401);
  }

  const token = signToken(userRecord);
  const safeUser = await userRepo.findById(userRecord.id);

  await auditRepo.logAudit({
    actorId: safeUser.id,
    actorRole: safeUser.role,
    action: 'USER_LOGIN',
    entityType: 'user',
    entityId: safeUser.id,
    details: { email: safeUser.email },
  });

  return { token, user: safeUser };
}

async function register({ fullName, email, password, departmentId, jobTitle }) {
  const normalizedEmail = String(email).trim().toLowerCase();
  const existing = await userRepo.findByEmail(normalizedEmail);
  if (existing) {
    throw new AppError('An account with this email already exists.', 409);
  }
  if (String(password).length < 6) {
    throw new AppError('Password must be at least 6 characters long.', 400);
  }

  const passwordHash = await bcrypt.hash(password, 10);
  const empCode = `ACE-${Math.floor(1000 + Math.random() * 9000)}`;
  const currentYear = new Date().getFullYear();

  const userId = await withTransaction(async (conn) => {
    const [res] = await conn.execute(
      `INSERT INTO users
        (employee_code, full_name, email, password_hash, role, department_id, job_title, location, joined_date)
       VALUES (?, ?, ?, ?, 'employee', ?, ?, 'Bengaluru (Hybrid)', CURDATE())`,
      [empCode, fullName.trim(), normalizedEmail, passwordHash, Number(departmentId), jobTitle.trim()]
    );
    const newId = res.insertId;

    await conn.execute(
      `INSERT INTO employee_leave_balances (user_id, leave_year) VALUES (?, ?)`,
      [newId, currentYear]
    );

    await auditRepo.logAudit(
      {
        actorId: newId,
        actorRole: 'employee',
        action: 'USER_REGISTERED',
        entityType: 'user',
        entityId: newId,
        details: { email: normalizedEmail, departmentId },
      },
      conn
    );

    return newId;
  });

  const safeUser = await userRepo.findById(userId);
  const token = signToken(safeUser);
  return { token, user: safeUser };
}

async function getProfile(userId) {
  const user = await userRepo.findById(userId);
  if (!user) throw new AppError('User not found.', 404);
  const leaveBalance = await userRepo.getLeaveBalance(userId);
  return { user, leaveBalance };
}

async function listDepartments() {
  return userRepo.listDepartments();
}

async function listEmployees() {
  return userRepo.listAllEmployees();
}

module.exports = {
  login,
  register,
  getProfile,
  listDepartments,
  listEmployees,
};
