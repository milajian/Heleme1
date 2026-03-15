import { supabase } from './supabase';
import type {
  Profile,
  UserProfile,
  UserProfileFormData,
  WaterPlan,
  WaterRecord,
  DailyStats,
} from '@/types/index';

// ==================== 用户资料相关 ====================

/**
 * 获取用户资料
 */
export async function getProfile(userId: string): Promise<Profile | null> {
  const { data, error } = await supabase
    .from('profiles')
    .select('*')
    .eq('id', userId)
    .maybeSingle();

  if (error) {
    console.error('获取用户资料失败:', error);
    return null;
  }
  return data;
}

/**
 * 更新用户资料
 */
export async function updateProfile(userId: string, updates: Partial<Profile>): Promise<boolean> {
  const { error } = await supabase
    .from('profiles')
    .update(updates)
    .eq('id', userId);

  if (error) {
    console.error('更新用户资料失败:', error);
    return false;
  }
  return true;
}

// ==================== 用户基础数据相关 ====================

/**
 * 获取用户基础数据
 */
export async function getUserProfile(userId: string): Promise<UserProfile | null> {
  const { data, error } = await supabase
    .from('user_profiles')
    .select('*')
    .eq('user_id', userId)
    .maybeSingle();

  if (error) {
    console.error('获取用户基础数据失败:', error);
    return null;
  }
  return data;
}

/**
 * 创建或更新用户基础数据
 */
export async function upsertUserProfile(
  userId: string,
  profileData: UserProfileFormData
): Promise<UserProfile | null> {
  const { data, error } = await supabase
    .from('user_profiles')
    .upsert(
      {
        user_id: userId,
        ...profileData,
      },
      {
        onConflict: 'user_id',
      }
    )
    .select()
    .single();

  if (error) {
    console.error('保存用户基础数据失败:', error);
    return null;
  }
  return data;
}

// ==================== 喝水计划相关 ====================

/**
 * 获取用户的活动喝水计划
 */
export async function getActiveWaterPlan(userId: string): Promise<WaterPlan | null> {
  const { data, error } = await supabase
    .from('water_plans')
    .select('*')
    .eq('user_id', userId)
    .eq('is_active', true)
    .order('created_at', { ascending: false })
    .limit(1)
    .maybeSingle();

  if (error) {
    console.error('获取活动喝水计划失败:', error);
    return null;
  }
  return data;
}

/**
 * 获取用户的所有喝水计划
 */
export async function getWaterPlans(userId: string, limit = 10): Promise<WaterPlan[]> {
  const { data, error } = await supabase
    .from('water_plans')
    .select('*')
    .eq('user_id', userId)
    .order('created_at', { ascending: false })
    .limit(limit);

  if (error) {
    console.error('获取喝水计划列表失败:', error);
    return [];
  }
  return Array.isArray(data) ? data : [];
}

/**
 * 创建喝水计划
 */
export async function createWaterPlan(
  userId: string,
  wakeTime: string,
  totalAmount: number,
  planData: unknown
): Promise<WaterPlan | null> {
  // 先将所有现有计划设为非活动状态
  await supabase
    .from('water_plans')
    .update({ is_active: false })
    .eq('user_id', userId)
    .eq('is_active', true);

  // 创建新计划
  const { data, error } = await supabase
    .from('water_plans')
    .insert({
      user_id: userId,
      wake_time: wakeTime,
      total_amount: totalAmount,
      plan_data: planData,
      is_active: true,
    })
    .select()
    .single();

  if (error) {
    console.error('创建喝水计划失败:', error);
    return null;
  }
  return data;
}

/**
 * 更新喝水计划
 */
export async function updateWaterPlan(
  planId: string,
  updates: Partial<WaterPlan>
): Promise<boolean> {
  const { error } = await supabase
    .from('water_plans')
    .update(updates)
    .eq('id', planId);

  if (error) {
    console.error('更新喝水计划失败:', error);
    return false;
  }
  return true;
}

/**
 * 删除喝水计划
 */
export async function deleteWaterPlan(planId: string): Promise<boolean> {
  const { error } = await supabase
    .from('water_plans')
    .delete()
    .eq('id', planId);

  if (error) {
    console.error('删除喝水计划失败:', error);
    return false;
  }
  return true;
}

// ==================== 喝水记录相关 ====================

/**
 * 获取指定日期的喝水记录
 */
export async function getWaterRecordsByDate(
  userId: string,
  date: string
): Promise<WaterRecord[]> {
  const { data, error } = await supabase
    .from('water_records')
    .select('*')
    .eq('user_id', userId)
    .eq('record_date', date)
    .order('scheduled_time', { ascending: true });

  if (error) {
    console.error('获取喝水记录失败:', error);
    return [];
  }
  return Array.isArray(data) ? data : [];
}

/**
 * 获取日期范围内的喝水记录
 */
export async function getWaterRecordsByDateRange(
  userId: string,
  startDate: string,
  endDate: string
): Promise<WaterRecord[]> {
  const { data, error } = await supabase
    .from('water_records')
    .select('*')
    .eq('user_id', userId)
    .gte('record_date', startDate)
    .lte('record_date', endDate)
    .order('scheduled_time', { ascending: true });

  if (error) {
    console.error('获取喝水记录失败:', error);
    return [];
  }
  return Array.isArray(data) ? data : [];
}

/**
 * 创建喝水记录
 */
export async function createWaterRecord(
  userId: string,
  planId: string | null,
  scheduledTime: string,
  amount: number,
  recordDate: string
): Promise<WaterRecord | null> {
  const { data, error } = await supabase
    .from('water_records')
    .insert({
      user_id: userId,
      plan_id: planId,
      scheduled_time: scheduledTime,
      amount,
      record_date: recordDate,
      completed: false,
    })
    .select()
    .single();

  if (error) {
    console.error('创建喝水记录失败:', error);
    return null;
  }
  return data;
}

/**
 * 批量创建喝水记录
 */
export async function createWaterRecords(
  records: Array<{
    user_id: string;
    plan_id: string | null;
    scheduled_time: string;
    amount: number;
    record_date: string;
  }>
): Promise<boolean> {
  const { error } = await supabase.from('water_records').insert(records);

  if (error) {
    console.error('批量创建喝水记录失败:', error);
    return false;
  }
  return true;
}

/**
 * 标记喝水记录为已完成
 */
export async function completeWaterRecord(recordId: string): Promise<boolean> {
  const { error } = await supabase
    .from('water_records')
    .update({
      completed: true,
      actual_time: new Date().toISOString(),
    })
    .eq('id', recordId);

  if (error) {
    console.error('标记喝水记录失败:', error);
    return false;
  }
  return true;
}

/**
 * 取消喝水记录完成状态
 */
export async function uncompleteWaterRecord(recordId: string): Promise<boolean> {
  const { error } = await supabase
    .from('water_records')
    .update({
      completed: false,
      actual_time: null,
    })
    .eq('id', recordId);

  if (error) {
    console.error('取消喝水记录失败:', error);
    return false;
  }
  return true;
}

/**
 * 删除喝水记录
 */
export async function deleteWaterRecord(recordId: string): Promise<boolean> {
  const { error } = await supabase
    .from('water_records')
    .delete()
    .eq('id', recordId);

  if (error) {
    console.error('删除喝水记录失败:', error);
    return false;
  }
  return true;
}

// ==================== 统计相关 ====================

/**
 * 获取每日统计数据
 */
export async function getDailyStats(userId: string, date: string): Promise<DailyStats | null> {
  const records = await getWaterRecordsByDate(userId, date);

  if (records.length === 0) {
    return null;
  }

  const totalScheduled = records.length;
  const completedRecords = records.filter((r) => r.completed);
  const totalCompleted = completedRecords.length;
  const completionRate = totalScheduled > 0 ? (totalCompleted / totalScheduled) * 100 : 0;
  const totalAmount = records.reduce((sum, r) => sum + r.amount, 0);
  const completedAmount = completedRecords.reduce((sum, r) => sum + r.amount, 0);

  return {
    date,
    total_scheduled: totalScheduled,
    total_completed: totalCompleted,
    completion_rate: Math.round(completionRate * 10) / 10,
    total_amount: totalAmount,
    completed_amount: completedAmount,
  };
}

/**
 * 获取日期范围内的统计数据
 */
export async function getStatsForDateRange(
  userId: string,
  startDate: string,
  endDate: string
): Promise<DailyStats[]> {
  const records = await getWaterRecordsByDateRange(userId, startDate, endDate);

  // 按日期分组
  const recordsByDate = new Map<string, WaterRecord[]>();
  for (const record of records) {
    const date = record.record_date;
    if (!recordsByDate.has(date)) {
      recordsByDate.set(date, []);
    }
    recordsByDate.get(date)?.push(record);
  }

  // 计算每日统计
  const stats: DailyStats[] = [];
  for (const [date, dateRecords] of recordsByDate) {
    const totalScheduled = dateRecords.length;
    const completedRecords = dateRecords.filter((r) => r.completed);
    const totalCompleted = completedRecords.length;
    const completionRate = totalScheduled > 0 ? (totalCompleted / totalScheduled) * 100 : 0;
    const totalAmount = dateRecords.reduce((sum, r) => sum + r.amount, 0);
    const completedAmount = completedRecords.reduce((sum, r) => sum + r.amount, 0);

    stats.push({
      date,
      total_scheduled: totalScheduled,
      total_completed: totalCompleted,
      completion_rate: Math.round(completionRate * 10) / 10,
      total_amount: totalAmount,
      completed_amount: completedAmount,
    });
  }

  return stats.sort((a, b) => a.date.localeCompare(b.date));
}
