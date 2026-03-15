export interface Option {
  label: string;
  value: string;
  icon?: React.ComponentType<{ className?: string }>;
  withCount?: boolean;
}

// 用户角色类型
export type UserRole = 'user' | 'admin';

// 活动水平类型
export type ActivityLevel = 'sedentary' | 'light' | 'moderate' | 'intense';

// 气候类型
export type ClimateType = 'cold' | 'temperate' | 'subtropical' | 'tropical';

// 性别类型
export type Gender = 'male' | 'female';

// 用户资料
export interface Profile {
  id: string;
  username: string | null;
  role: UserRole;
  created_at: string;
  updated_at: string;
}

// 用户基础数据
export interface UserProfile {
  id: string;
  user_id: string;
  age: number;
  gender: Gender;
  weight: number;
  height: number;
  activity_level: ActivityLevel;
  climate: ClimateType;
  created_at: string;
  updated_at: string;
}

// 喝水时间点
export interface WaterTimeSlot {
  time: string; // HH:mm 格式
  amount: number; // 毫升
  label?: string; // 时间段标签，如"早晨"、"上午"等
}

// 喝水计划
export interface WaterPlan {
  id: string;
  user_id: string;
  wake_time: string; // HH:mm 格式
  total_amount: number; // 总量（毫升）
  plan_data: WaterTimeSlot[]; // 喝水时间点数组
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

// 喝水记录
export interface WaterRecord {
  id: string;
  user_id: string;
  plan_id: string | null;
  scheduled_time: string; // ISO 8601 格式
  actual_time: string | null; // ISO 8601 格式
  amount: number; // 毫升
  completed: boolean;
  record_date: string; // YYYY-MM-DD 格式
  created_at: string;
}

// 表单数据类型
export interface UserProfileFormData {
  age: number;
  gender: Gender;
  weight: number;
  height: number;
  activity_level: ActivityLevel;
  climate: ClimateType;
}

export interface WakeTimeFormData {
  wake_time: string; // HH:mm 格式
}

// 统计数据类型
export interface DailyStats {
  date: string;
  total_scheduled: number;
  total_completed: number;
  completion_rate: number;
  total_amount: number;
  completed_amount: number;
}

