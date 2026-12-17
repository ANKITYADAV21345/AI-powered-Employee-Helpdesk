const authService = require('../services/authService');
const { requireFields } = require('../middleware/validateMiddleware');

async function login(req, res, next) {
  try {
    requireFields(req.body, ['email', 'password']);
    const data = await authService.login(req.body);
    res.json(data);
  } catch (err) {
    next(err);
  }
}

async function register(req, res, next) {
  try {
    requireFields(req.body, ['fullName', 'email', 'password', 'departmentId', 'jobTitle']);
    const data = await authService.register(req.body);
    res.status(201).json(data);
  } catch (err) {
    next(err);
  }
}

async function me(req, res, next) {
  try {
    const data = await authService.getProfile(req.user.id);
    res.json(data);
  } catch (err) {
    next(err);
  }
}

async function listDepartments(req, res, next) {
  try {
    const departments = await authService.listDepartments();
    res.json({ departments });
  } catch (err) {
    next(err);
  }
}

async function listEmployees(req, res, next) {
  try {
    const employees = await authService.listEmployees();
    res.json({ employees });
  } catch (err) {
    next(err);
  }
}

module.exports = {
  login,
  register,
  me,
  listDepartments,
  listEmployees,
};
