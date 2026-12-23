import type { AdminPagination } from "@/lib/admin-types";

export interface AdminContactMessage {
  id: string;
  name: string;
  email: string;
  subject: string;
  message: string;
  createdAt: string | null;
}

export interface AdminContactMessageListData {
  messages: AdminContactMessage[];
  pagination: AdminPagination;
}

export interface AdminContactMessageListQuery {
  page?: number;
  limit?: number;
}
