export enum QuestionStatus {
    PENDING = 'Pending',
    ESCALATED = 'Escalated',
    ANSWERED = 'Answered'
  }
  
  export interface User {
    user_id: number;
    username: string;
    email: string;
    is_admin: boolean;
  }
  
  export interface Answer {
    answer_id: number;
    message: string;
    timestamp: string;
    author: string;
  }
  
  export interface Question {
    question_id: number;
    message: string;
    status: QuestionStatus;
    timestamp: string;
    author: string;
    answers: Answer[];
  }
  
  export interface AuthResponse {
    access_token: string;
    token_type: string;
    user: User;
  }
  
  export interface WebSocketMessage {
    type: 'new_question' | 'new_answer' | 'status_update' | 'admin_notification' | 'pong';
    data?: any;
    message?: string;
  }