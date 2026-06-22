// 관리자 대시보드 (Step 9).

export interface MatchStats {
  total: number;
  matched: number;
  pending: number;
  expired: number;
  /** 알림 대비 양방향 호감 비율 (matched / total) */
  matchRate: number;
}

export interface AdminStats {
  totalUsers: number;
  premiumUsers: number;
  premiumConversionRate: number;
  /** 오늘(자정 이후) 매칭 알림 발송 수 */
  notificationsToday: number;
  matches: MatchStats;
  pendingReports: number;
}

export type ReportStatus = 'pending' | 'reviewed' | 'actioned';

/** 유저가 위험 유저를 신고 */
export interface ReportInput {
  reportedUserId: string;
  reason: string;
}

export interface ReportView {
  id: string;
  /** 신고 대상이 탈퇴한 경우 null */
  reportedId: string | null;
  reason: string;
  status: ReportStatus;
  createdAt: string;
}
