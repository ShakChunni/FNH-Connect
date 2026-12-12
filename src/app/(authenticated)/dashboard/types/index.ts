export type DashboardSource = "admissions" | "pathology" | "chamber" | "hsi";

export type ActivityStatus = "recorded" | "discharge-logged" | "report-complete" | "report-open";

export interface DashboardActivity {
  id: number;
  source: DashboardSource;
  name: string;
  reference: string;
  date: string;
  department?: string;
  status: ActivityStatus;
}

export interface DashboardWorkload {
  source: DashboardSource;
  today: number;
  recent: DashboardActivity[];
}

export interface PatientCreationStat {
  staffId: number;
  staffName: string;
  today: number;
  last7Days: number;
  last30Days: number;
  allTime: number;
}

export interface AdmissionGroupStat {
  id: number;
  name: string;
  today: number;
  last7Days: number;
  last30Days: number;
  allTime: number;
}

export interface AdmissionBreakdownStats {
  byDoctor: AdmissionGroupStat[];
  byDepartment: AdmissionGroupStat[];
}

export interface DashboardData {
  snapshotAt: string;
  workload: DashboardWorkload[];
  patientCreationStats: PatientCreationStat[];
  admissionBreakdown?: AdmissionBreakdownStats;
}
