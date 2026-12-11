import { taskService } from '../services/taskService.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const createTask = asyncHandler(async (req, res) => {
  const task = await taskService.createTask(req.body, req.user.id);
  res.status(201).json({
    success: true,
    task,
  });
});

export const getTasks = asyncHandler(async (req, res) => {
  const result = await taskService.listTasks(req.query);
  res.status(200).json({
    success: true,
    ...result,
  });
});

export const getMyTasks = asyncHandler(async (req, res) => {
  const tasks = await taskService.listMyTasks(req.user.id);
  res.status(200).json({
    success: true,
    tasks,
  });
});

export const getTaskById = asyncHandler(async (req, res) => {
  const task = await taskService.getTaskById(req.params.id, req.user?.id || null);
  res.status(200).json({
    success: true,
    task,
  });
});

export const updateTask = asyncHandler(async (req, res) => {
  const task = await taskService.updateTask(req.params.id, req.body, req.user.id);
  res.status(200).json({
    success: true,
    task,
  });
});

export const deleteTask = asyncHandler(async (req, res) => {
  const result = await taskService.deleteTask(req.params.id, req.user.id);
  res.status(200).json({
    success: true,
    ...result,
  });
});
