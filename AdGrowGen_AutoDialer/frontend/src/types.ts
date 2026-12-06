export type CallResult = '' | 'Interested' | 'Not Interested' | 'Not Answered' | 'Busy' | 'Call Back' | 'Wrong Number'
export interface Contact { id: string; name: string; phone: string; result: CallResult; notes: string }
export interface User { id: string; name: string; email: string }
export interface AuthResponse { access_token: string; token_type: string; user: User }
