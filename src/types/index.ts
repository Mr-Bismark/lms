export type Role = 'admin' | 'librarian' | 'patron'

export interface Profile {
  id: string
  full_name: string
  email: string
  index_number: string | null
  role: Role
  status: 'active' | 'suspended'
  avatar_url: string | null
  created_at: string
  updated_at: string
}

export interface BookTitle {
  id: string
  title: string
  author: string
  isbn: string | null
  category: string | null
  publisher: string | null
  description: string | null
  discontinued: boolean
  created_at: string
}

export interface BookCopy {
  id: string
  title_id: string
  barcode: string
  location: string | null
  condition: 'new' | 'good' | 'worn' | 'damaged'
  status: 'available' | 'checked_out' | 'reserved' | 'lost' | 'withdrawn'
  withdrawn_at: string | null
  created_at: string
}

export interface Loan {
  id: string
  copy_id: string
  patron_id: string
  checked_out_at: string
  due_at: string
  returned_at: string | null
  fine_amount: number
  fine_paid: boolean
}

export interface Reservation {
  id: string
  title_id: string
  patron_id: string
  status: 'pending' | 'fulfilled' | 'cancelled' | 'rejected' | 'expired'
  loan_id: string | null
  created_at: string
}

export interface Notification {
  id: string
  recipient_id: string
  sender_id: string | null
  type: 'return_reminder' | 'general'
  title: string
  body: string
  loan_id: string | null
  read_at: string | null
  created_at: string
}
