export interface CreatePaymentRequest {
  orderId: number;
  paymentMethod: 'UPI' | 'Card' | 'CashOnDelivery';
}

export interface UpdatePaymentStatusRequest {
  paymentStatus: 'Completed' | 'Failed';
}

export interface PaymentResponse {
  paymentId: number;
  orderId: number;
  amount: number;
  paymentMethod: string;
  paymentStatus: string;
  paymentDate: string | null;
}
