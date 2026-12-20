import type {Role} from "./auth";
export interface RecordName { id:number; name:string }
export interface Equipment { id:number; code:string; name:string; description:string|null; category:string; category_id:number; home_location:string; home_location_id:number; retired:boolean; current_status:"in_cage"|"checked_out"|"overdue"; current_holder:string|null; due_at:string|null; maintenance:boolean }
export interface Reservation { id:number; item_id:number; member_id:number; code:string; item_name:string; member_name:string; start_at:string; end_at:string; status:"pending"|"confirmed"|"cancelled"|"fulfilled" }
export interface Loan {id:number;item_id:number;member_id:number;code:string;item_name:string;borrower:string;out_at:string;due_at:string;returned_at:string|null;return_condition:string|null;return_note:string|null;status:"active"|"overdue"|"returned";keeper_out_id:number;keeper_in_id:number|null}
export interface History {id:number;borrower:string;out_at:string;due_at:string;returned_at:string|null;return_condition:string|null;return_note:string|null}
export interface Waiting {id:number;item_id:number;member_id:number;code:string;item_name:string;member_name:string;wanted_start:string;wanted_end:string;position:number}
export interface FollowUp {id:number;loan_id:number;code:string;item_name:string;raised_at:string;cleared_at:string|null;cleared_by_name:string|null;return_note:string|null}
export interface Account {id:number;username:string;full_name:string;role:Role;active:boolean}
export interface Monthly {category:string;total_loans:number;category_id:number}
