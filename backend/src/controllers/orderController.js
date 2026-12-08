import { orderService } from '../services/orderService.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const getMyOrders = asyncHandler(async (req, res) => {
  const result = await orderService.getMyOrders(req.user.id, req.user.role);
  res.status(200).json({
    success: true,
    ...result,
  });
});

export const getOrderById = asyncHandler(async (req, res) => {
  const order = await orderService.getOrderById(req.params.id, req.user.id);
  res.status(200).json({
    success: true,
    order,
  });
});

export const submitOrderWork = asyncHandler(async (req, res) => {
  const order = await orderService.submitWork(req.params.id, req.body, req.user.id);
  res.status(200).json({
    success: true,
    order,
  });
});

export const completeOrder = asyncHandler(async (req, res) => {
  const order = await orderService.completeOrder(req.params.id, req.user.id);
  res.status(200).json({
    success: true,
    order,
  });
});
