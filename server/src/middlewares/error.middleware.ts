import { Request, Response, NextFunction } from 'express';
import { CustomError } from '../core/errors/custom.error';
import { ZodError } from 'zod';

export const errorHandler = (
  err: Error,
  req: Request,
  res: Response,
  next: NextFunction
) => {
  if (err instanceof CustomError) {
    return res.status(err.statusCode).json({ error: err.message });
  }

  if (err instanceof ZodError) {
    return res.status(400).json({
      error: 'Validation Error',
      details: err.errors,
    });
  }

  console.error('Unhandled Error:', err);
  return res.status(500).json({ error: 'Internal Server Error' });
};
