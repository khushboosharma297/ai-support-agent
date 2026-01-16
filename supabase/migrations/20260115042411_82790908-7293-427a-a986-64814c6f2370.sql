-- Create enum for agent types
CREATE TYPE agent_type AS ENUM ('router', 'support', 'order', 'billing');

-- Create enum for order status
CREATE TYPE order_status AS ENUM ('pending', 'processing', 'shipped', 'delivered', 'cancelled');

-- Create enum for payment status
CREATE TYPE payment_status AS ENUM ('pending', 'completed', 'failed', 'refunded');

-- Create enum for refund status
CREATE TYPE refund_status AS ENUM ('pending', 'approved', 'rejected', 'completed');

-- Create conversations table
CREATE TABLE public.conversations (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  session_id TEXT NOT NULL,
  title TEXT DEFAULT 'New Conversation',
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Create messages table
CREATE TABLE public.messages (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  conversation_id UUID NOT NULL REFERENCES public.conversations(id) ON DELETE CASCADE,
  role TEXT NOT NULL CHECK (role IN ('user', 'assistant', 'system')),
  content TEXT NOT NULL,
  agent_type agent_type,
  metadata JSONB DEFAULT '{}',
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Create customers table (for mock data)
CREATE TABLE public.customers (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  name TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE,
  phone TEXT,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Create orders table
CREATE TABLE public.orders (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  customer_id UUID NOT NULL REFERENCES public.customers(id),
  order_number TEXT NOT NULL UNIQUE,
  status order_status NOT NULL DEFAULT 'pending',
  total_amount DECIMAL(10,2) NOT NULL,
  shipping_address TEXT,
  tracking_number TEXT,
  estimated_delivery DATE,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Create order_items table
CREATE TABLE public.order_items (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  order_id UUID NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
  product_name TEXT NOT NULL,
  quantity INTEGER NOT NULL DEFAULT 1,
  unit_price DECIMAL(10,2) NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Create invoices table
CREATE TABLE public.invoices (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  customer_id UUID NOT NULL REFERENCES public.customers(id),
  order_id UUID REFERENCES public.orders(id),
  invoice_number TEXT NOT NULL UNIQUE,
  amount DECIMAL(10,2) NOT NULL,
  status payment_status NOT NULL DEFAULT 'pending',
  due_date DATE,
  paid_at TIMESTAMP WITH TIME ZONE,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Create payments table
CREATE TABLE public.payments (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  customer_id UUID NOT NULL REFERENCES public.customers(id),
  invoice_id UUID REFERENCES public.invoices(id),
  amount DECIMAL(10,2) NOT NULL,
  payment_method TEXT,
  status payment_status NOT NULL DEFAULT 'pending',
  transaction_id TEXT,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Create refunds table
CREATE TABLE public.refunds (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  payment_id UUID NOT NULL REFERENCES public.payments(id),
  customer_id UUID NOT NULL REFERENCES public.customers(id),
  amount DECIMAL(10,2) NOT NULL,
  reason TEXT,
  status refund_status NOT NULL DEFAULT 'pending',
  processed_at TIMESTAMP WITH TIME ZONE,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Create faq_articles table for support agent
CREATE TABLE public.faq_articles (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  title TEXT NOT NULL,
  content TEXT NOT NULL,
  category TEXT NOT NULL,
  keywords TEXT[],
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Create agents table to track available agents
CREATE TABLE public.agents (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  type agent_type NOT NULL UNIQUE,
  name TEXT NOT NULL,
  description TEXT,
  capabilities JSONB DEFAULT '[]',
  is_active BOOLEAN DEFAULT true,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Enable RLS on all tables (public access for demo purposes)
ALTER TABLE public.conversations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.customers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.order_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.invoices ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.refunds ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.faq_articles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.agents ENABLE ROW LEVEL SECURITY;

-- Create policies for public access (demo mode - no auth required)
CREATE POLICY "Public read conversations" ON public.conversations FOR SELECT USING (true);
CREATE POLICY "Public insert conversations" ON public.conversations FOR INSERT WITH CHECK (true);
CREATE POLICY "Public update conversations" ON public.conversations FOR UPDATE USING (true);
CREATE POLICY "Public delete conversations" ON public.conversations FOR DELETE USING (true);

CREATE POLICY "Public read messages" ON public.messages FOR SELECT USING (true);
CREATE POLICY "Public insert messages" ON public.messages FOR INSERT WITH CHECK (true);

CREATE POLICY "Public read customers" ON public.customers FOR SELECT USING (true);
CREATE POLICY "Public read orders" ON public.orders FOR SELECT USING (true);
CREATE POLICY "Public update orders" ON public.orders FOR UPDATE USING (true);
CREATE POLICY "Public read order_items" ON public.order_items FOR SELECT USING (true);
CREATE POLICY "Public read invoices" ON public.invoices FOR SELECT USING (true);
CREATE POLICY "Public read payments" ON public.payments FOR SELECT USING (true);
CREATE POLICY "Public read refunds" ON public.refunds FOR SELECT USING (true);
CREATE POLICY "Public update refunds" ON public.refunds FOR UPDATE USING (true);
CREATE POLICY "Public read faq_articles" ON public.faq_articles FOR SELECT USING (true);
CREATE POLICY "Public read agents" ON public.agents FOR SELECT USING (true);

-- Create indexes for better query performance
CREATE INDEX idx_messages_conversation ON public.messages(conversation_id);
CREATE INDEX idx_orders_customer ON public.orders(customer_id);
CREATE INDEX idx_orders_number ON public.orders(order_number);
CREATE INDEX idx_invoices_customer ON public.invoices(customer_id);
CREATE INDEX idx_payments_customer ON public.payments(customer_id);
CREATE INDEX idx_refunds_customer ON public.refunds(customer_id);

-- Enable realtime for messages
ALTER PUBLICATION supabase_realtime ADD TABLE public.messages;

-- Create function to update timestamps
CREATE OR REPLACE FUNCTION public.update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SET search_path = public;

-- Create triggers for automatic timestamp updates
CREATE TRIGGER update_conversations_updated_at
  BEFORE UPDATE ON public.conversations
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_orders_updated_at
  BEFORE UPDATE ON public.orders
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();

-- Insert default agents
INSERT INTO public.agents (type, name, description, capabilities) VALUES
('router', 'Router Agent', 'Analyzes incoming queries and delegates to appropriate sub-agents', '["intent_classification", "query_routing", "fallback_handling"]'),
('support', 'Support Agent', 'Handles general support inquiries, FAQs, and troubleshooting', '["faq_lookup", "troubleshooting", "conversation_history"]'),
('order', 'Order Agent', 'Handles order status, tracking, modifications, and cancellations', '["fetch_order_details", "check_delivery_status", "modify_order", "cancel_order"]'),
('billing', 'Billing Agent', 'Handles payment issues, refunds, invoices, and subscription queries', '["get_invoice_details", "check_refund_status", "payment_history", "subscription_info"]');

-- Insert sample customers
INSERT INTO public.customers (id, name, email, phone) VALUES
('a1b2c3d4-e5f6-7890-abcd-ef1234567890', 'John Smith', 'john.smith@email.com', '+1-555-0101'),
('b2c3d4e5-f6a7-8901-bcde-f12345678901', 'Sarah Johnson', 'sarah.j@email.com', '+1-555-0102'),
('c3d4e5f6-a7b8-9012-cdef-123456789012', 'Mike Williams', 'mike.w@email.com', '+1-555-0103');

-- Insert sample orders
INSERT INTO public.orders (id, customer_id, order_number, status, total_amount, shipping_address, tracking_number, estimated_delivery) VALUES
('d4e5f6a7-b8c9-0123-defa-234567890123', 'a1b2c3d4-e5f6-7890-abcd-ef1234567890', 'ORD-2024-001', 'shipped', 299.99, '123 Main St, New York, NY 10001', 'TRACK123456789', '2024-02-15'),
('e5f6a7b8-c9d0-1234-efab-345678901234', 'a1b2c3d4-e5f6-7890-abcd-ef1234567890', 'ORD-2024-002', 'processing', 149.50, '123 Main St, New York, NY 10001', NULL, NULL),
('f6a7b8c9-d0e1-2345-fabc-456789012345', 'b2c3d4e5-f6a7-8901-bcde-f12345678901', 'ORD-2024-003', 'delivered', 89.99, '456 Oak Ave, Los Angeles, CA 90001', 'TRACK987654321', '2024-01-20'),
('a7b8c9d0-e1f2-3456-abcd-567890123456', 'c3d4e5f6-a7b8-9012-cdef-123456789012', 'ORD-2024-004', 'pending', 459.00, '789 Pine Rd, Chicago, IL 60601', NULL, NULL);

-- Insert sample order items
INSERT INTO public.order_items (order_id, product_name, quantity, unit_price) VALUES
('d4e5f6a7-b8c9-0123-defa-234567890123', 'Wireless Headphones Pro', 1, 199.99),
('d4e5f6a7-b8c9-0123-defa-234567890123', 'USB-C Cable Pack', 2, 49.99),
('e5f6a7b8-c9d0-1234-efab-345678901234', 'Smart Watch Band', 1, 79.50),
('e5f6a7b8-c9d0-1234-efab-345678901234', 'Screen Protector', 2, 35.00),
('f6a7b8c9-d0e1-2345-fabc-456789012345', 'Phone Case Premium', 1, 89.99),
('a7b8c9d0-e1f2-3456-abcd-567890123456', 'Laptop Stand Deluxe', 1, 159.00),
('a7b8c9d0-e1f2-3456-abcd-567890123456', 'Keyboard Wireless', 1, 300.00);

-- Insert sample invoices
INSERT INTO public.invoices (id, customer_id, order_id, invoice_number, amount, status, due_date, paid_at) VALUES
('b8c9d0e1-f2a3-4567-bcde-678901234567', 'a1b2c3d4-e5f6-7890-abcd-ef1234567890', 'd4e5f6a7-b8c9-0123-defa-234567890123', 'INV-2024-001', 299.99, 'completed', '2024-02-01', '2024-01-15 10:30:00+00'),
('c9d0e1f2-a3b4-5678-cdef-789012345678', 'a1b2c3d4-e5f6-7890-abcd-ef1234567890', 'e5f6a7b8-c9d0-1234-efab-345678901234', 'INV-2024-002', 149.50, 'pending', '2024-02-20', NULL),
('d0e1f2a3-b4c5-6789-defa-890123456789', 'b2c3d4e5-f6a7-8901-bcde-f12345678901', 'f6a7b8c9-d0e1-2345-fabc-456789012345', 'INV-2024-003', 89.99, 'completed', '2024-01-25', '2024-01-18 14:15:00+00'),
('e1f2a3b4-c5d6-7890-efab-901234567890', 'c3d4e5f6-a7b8-9012-cdef-123456789012', 'a7b8c9d0-e1f2-3456-abcd-567890123456', 'INV-2024-004', 459.00, 'pending', '2024-02-28', NULL);

-- Insert sample payments
INSERT INTO public.payments (id, customer_id, invoice_id, amount, payment_method, status, transaction_id) VALUES
('f2a3b4c5-d6e7-8901-fabc-012345678901', 'a1b2c3d4-e5f6-7890-abcd-ef1234567890', 'b8c9d0e1-f2a3-4567-bcde-678901234567', 299.99, 'credit_card', 'completed', 'TXN-CC-001'),
('a3b4c5d6-e7f8-9012-abcd-123456789012', 'b2c3d4e5-f6a7-8901-bcde-f12345678901', 'd0e1f2a3-b4c5-6789-defa-890123456789', 89.99, 'paypal', 'completed', 'TXN-PP-001');

-- Insert sample refunds
INSERT INTO public.refunds (id, payment_id, customer_id, amount, reason, status, processed_at) VALUES
('b4c5d6e7-f8a9-0123-bcde-234567890123', 'f2a3b4c5-d6e7-8901-fabc-012345678901', 'a1b2c3d4-e5f6-7890-abcd-ef1234567890', 49.99, 'Product defective - USB-C Cable', 'completed', '2024-01-20 09:00:00+00'),
('c5d6e7f8-a9b0-1234-cdef-345678901234', 'a3b4c5d6-e7f8-9012-abcd-123456789012', 'b2c3d4e5-f6a7-8901-bcde-f12345678901', 89.99, 'Changed mind - full refund requested', 'pending', NULL);

-- Insert FAQ articles
INSERT INTO public.faq_articles (title, content, category, keywords) VALUES
('How do I track my order?', 'To track your order, go to "My Orders" section and click on the order you want to track. You''ll find the tracking number and a link to the carrier''s tracking page. Alternatively, you can contact our support team with your order number.', 'orders', ARRAY['track', 'tracking', 'order', 'shipping', 'delivery']),
('What is your return policy?', 'We offer a 30-day return policy for most items. Products must be unused and in original packaging. To initiate a return, go to your order history and select "Return Item". Refunds are processed within 5-7 business days.', 'returns', ARRAY['return', 'refund', 'exchange', 'policy', 'money back']),
('How do I cancel an order?', 'You can cancel an order if it hasn''t been shipped yet. Go to "My Orders", select the order, and click "Cancel Order". If the order has already shipped, you''ll need to wait for delivery and then initiate a return.', 'orders', ARRAY['cancel', 'cancellation', 'order', 'stop']),
('Payment methods accepted', 'We accept all major credit cards (Visa, MasterCard, American Express), PayPal, Apple Pay, and Google Pay. For orders over $500, we also offer payment plans through Affirm.', 'billing', ARRAY['payment', 'pay', 'credit card', 'paypal', 'methods']),
('How do I request a refund?', 'To request a refund, go to your order history, select the item, and click "Request Refund". Provide a reason and our team will review your request within 24-48 hours. Approved refunds are credited to your original payment method.', 'billing', ARRAY['refund', 'money', 'return', 'credit']),
('Troubleshooting login issues', 'If you''re having trouble logging in: 1) Clear your browser cache and cookies 2) Try resetting your password 3) Make sure caps lock is off 4) Try a different browser. If issues persist, contact support.', 'support', ARRAY['login', 'password', 'access', 'account', 'trouble']),
('Contact customer support', 'You can reach us via: Live Chat (24/7), Email: support@example.com (response within 24hrs), Phone: 1-800-SUPPORT (Mon-Fri 9am-6pm EST). For urgent order issues, please use live chat.', 'support', ARRAY['contact', 'support', 'help', 'phone', 'email', 'chat']);