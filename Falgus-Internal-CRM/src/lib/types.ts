export type Team = 'sales' | 'ops' | 'admin';
export type Who = { id: string; name: string; team: Team };
export type User = { id: string; name: string; phone: string; email?: string; team: Team; active: boolean; lastLoginAt?: string | null; createdAt?: string; };
export type Status = 'requested' | 'approved' | 'picked' | 'rejected' | 'cancelled';
export type Farmer = { _id: string; mobile: string; name: string; village: string; district: string; createdBy: Who; createdAt?: string };
export type Order = {
  _id: string; orderNo: string; farmer: { mobile: string; name: string; village: string; district: string };
  kg: number; originalKg?: number; kgLoaded: number | null; rate: number; amount: number; paid: number; refunded: number; due: number;
  pickupDate: string; note: string; status: Status; token: string | null;
  vehicle: { number: string; driverName: string; driverPhone: string; type?: string } | null;
  createdAt: string; createdBy: Who; approvedAt?: string | null; approvedBy?: Who | null; pickedAt?: string | null; pickedBy?: Who | null;
  rejectReason?: string; cancelReason?: string; dueAtPickup?: number; creditNote?: string; editedAt?: string | null;
  invoice?: { number: string; issuedAt: string; revisedAt?: string | null; emailedAt?: string | null; emailedTo?: string } | null;
};
export type Payment = {
  _id: string; orderId: string; orderNo: string; kind: 'pay' | 'refund'; amount: number; mode: string; ref: string; note: string;
  stage: 'before_pickup' | 'at_pickup' | 'after_pickup'; at: string; by: Who;
  status?: 'pending_review' | 'verified' | 'rejected';
  proofName?: string; proofUrl?: string; reviewedAt?: string; reviewedBy?: Who;
};
export type Activity = { _id: string; at: string; by: Who; action: string; orderId?: string | null; orderNo: string | null; detail: string };
export type Settings = {
  pricePerKg: number; minKg: number; maxKg: number; gstPct: number; bizName: string; legalName: string; address: string;
  phone: string; gstin: string; payNote: string; orderPrefix: string; invoicePrefix: string; invoiceEmail: string;
};
export type Bootstrap = {
  user: User; settings: Settings; today: string; mailReady: boolean; orders: Order[]; payments: Payment[];
  farmers: Farmer[]; users?: User[]; activity?: Activity[];
};
export type GateCheck = {
  token: string; id: string; orderNo: string; status: Status;
  farmerName: string; village: string; mobile: string;
  pickupDate: string; vehicleNo: string; driverName: string; driverPhone: string;
  pickedAt?: string | null;
};
export type GateResponse = { found: false } | { found: true; check: GateCheck };
export type SalesReportRow = {
  id: string; name: string; orders: number; picked: number; kg: number; sales: number; collected: number; due: number;
};
export type OpsReportRow = {
  id: string; name: string; approved: number; rejected: number; picked: number; kgLoaded: number; collected: number;
};
export type ReportResponse = {
  from: string; to: string; sales: SalesReportRow[]; ops: OpsReportRow[];
};
