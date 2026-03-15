import type { ActivityLevel, ClimateType, Gender, WaterTimeSlot } from '@/types/index';

/**
 * 计算每日推荐饮水量（毫升）
 * 基于体重、年龄、性别、活动水平和气候条件
 */
export function calculateDailyWaterIntake(
  weight: number,
  age: number,
  gender: Gender,
  activityLevel: ActivityLevel,
  climate: ClimateType
): number {
  // 基础计算：体重 × 30-35ml/kg
  let baseAmount = weight * 33;

  // 性别调整
  if (gender === 'female') {
    baseAmount *= 0.95; // 女性略少5%
  }

  // 年龄调整
  if (age > 65) {
    baseAmount *= 0.9; // 老年人略少10%
  } else if (age < 30) {
    baseAmount *= 1.05; // 年轻人略多5%
  }

  // 活动水平调整
  const activityMultiplier: Record<ActivityLevel, number> = {
    sedentary: 1.0,
    light: 1.15,
    moderate: 1.3,
    intense: 1.5,
  };
  baseAmount *= activityMultiplier[activityLevel];

  // 气候调整
  const climateMultiplier: Record<ClimateType, number> = {
    cold: 0.95,
    temperate: 1.0,
    subtropical: 1.1,
    tropical: 1.2,
  };
  baseAmount *= climateMultiplier[climate];

  // 四舍五入到最接近的50ml
  return Math.round(baseAmount / 50) * 50;
}

/**
 * 生成喝水计划
 * 根据起床时间和总饮水量，智能分配喝水时间点
 * 遵循科学饮水原则：
 * 1. 70%-75%水量在起床后8小时内完成
 * 2. 睡前4小时基本停止喝水
 * 
 * 分为四个阶段：
 * - 启动杯：起床后立即补充（15-18%）
 * - 密集补水段：起床后1-8小时（完成剩余的55-60%，使前8小时总计达到70-75%）
 * - 维持段：起床后8-12小时（20-25%）
 * - 收水段：睡前4小时前的少量补充（5-10%）
 */
export function generateWaterPlan(wakeTime: string, totalAmount: number): WaterTimeSlot[] {
  const [wakeHour, wakeMinute] = wakeTime.split(':').map(Number);
  
  // 计算起床时间的分钟数（从0:00开始）
  const wakeMinutes = wakeHour * 60 + wakeMinute;
  
  // 假设睡眠时间为起床后16小时
  const sleepMinutes = (wakeMinutes + 16 * 60) % (24 * 60);
  // 睡前4小时停止喝水
  const stopDrinkingMinutes = (sleepMinutes - 4 * 60 + 24 * 60) % (24 * 60);
  
  // 计算各时间段的分钟数
  const intensiveEndMinutes = (wakeMinutes + 8 * 60) % (24 * 60); // 起床后8小时
  const maintainEndMinutes = (wakeMinutes + 12 * 60) % (24 * 60); // 起床后12小时
  
  // 时间段标签
  const getTimeLabel = (minutesFromWake: number): string => {
    if (minutesFromWake === 0) return '启动杯';
    if (minutesFromWake <= 8 * 60) return '密集补水';
    if (minutesFromWake <= 12 * 60) return '维持段';
    return '收水段';
  };
  
  const getTimeOfDayLabel = (hour: number): string => {
    if (hour >= 6 && hour < 9) return '早晨';
    if (hour >= 9 && hour < 12) return '上午';
    if (hour >= 12 && hour < 14) return '午间';
    if (hour >= 14 && hour < 17) return '下午';
    if (hour >= 17 && hour < 19) return '傍晚';
    if (hour >= 19 && hour < 22) return '晚间';
    return '深夜';
  };
  
  // 水量分配策略
  const startupAmount = Math.round(totalAmount * 0.17 / 50) * 50; // 启动杯：17%
  const intensiveTargetPercent = 0.73; // 前8小时目标：73%
  const maintainPercent = 0.22; // 维持段：22%
  const windDownPercent = 0.05; // 收水段：5%
  
  const intensiveTotalAmount = Math.round(totalAmount * intensiveTargetPercent / 50) * 50;
  const maintainTotalAmount = Math.round(totalAmount * maintainPercent / 50) * 50;
  const windDownTotalAmount = Math.round(totalAmount * windDownPercent / 50) * 50;
  
  // 密集补水段剩余水量（减去启动杯）
  const intensiveRemaining = intensiveTotalAmount - startupAmount;
  
  // 计算各阶段的喝水次数
  // 密集补水段：每1.5小时一次（8小时约5次，加上启动杯共6次）
  const intensiveCount = Math.floor(8 * 60 / 90); // 约5次
  // 维持段：每2小时一次（4小时约2次）
  const maintainCount = Math.floor(4 * 60 / 120); // 约2次
  // 收水段：1-2次少量补充
  const windDownCount = 1;
  
  const totalDrinkCount = 1 + intensiveCount + maintainCount + windDownCount;
  
  // 计算每次水量
  const intensiveAmountPer = intensiveCount > 0 
    ? Math.round(intensiveRemaining / intensiveCount / 50) * 50 
    : 0;
  const maintainAmountPer = maintainCount > 0 
    ? Math.round(maintainTotalAmount / maintainCount / 50) * 50 
    : 0;
  const windDownAmountPer = windDownCount > 0 
    ? Math.round(windDownTotalAmount / windDownCount / 50) * 50 
    : 0;
  
  // 生成喝水时间点
  const timeSlots: WaterTimeSlot[] = [];
  let accumulatedAmount = 0;
  let currentIndex = 0;
  
  // 1. 启动杯（起床后立即）
  const startHour = Math.floor(wakeMinutes / 60);
  const startMinute = wakeMinutes % 60;
  timeSlots.push({
    time: `${startHour.toString().padStart(2, '0')}:${startMinute.toString().padStart(2, '0')}`,
    amount: startupAmount,
    label: '启动杯',
  });
  accumulatedAmount += startupAmount;
  currentIndex++;
  
  // 2. 密集补水段（起床后1-8小时，每1.5小时）
  for (let i = 0; i < intensiveCount; i++) {
    const minutesFromWake = 90 * (i + 1); // 从90分钟后开始
    const totalMinutes = (wakeMinutes + minutesFromWake) % (24 * 60);
    const hour = Math.floor(totalMinutes / 60);
    const minute = totalMinutes % 60;
    
    timeSlots.push({
      time: `${hour.toString().padStart(2, '0')}:${minute.toString().padStart(2, '0')}`,
      amount: intensiveAmountPer,
      label: `密集补水 · ${getTimeOfDayLabel(hour)}`,
    });
    accumulatedAmount += intensiveAmountPer;
    currentIndex++;
  }
  
  // 3. 维持段（起床后8-12小时，每2小时）
  for (let i = 0; i < maintainCount; i++) {
    const minutesFromWake = 8 * 60 + 120 * (i + 1); // 从8小时后开始
    const totalMinutes = (wakeMinutes + minutesFromWake) % (24 * 60);
    const hour = Math.floor(totalMinutes / 60);
    const minute = totalMinutes % 60;
    
    timeSlots.push({
      time: `${hour.toString().padStart(2, '0')}:${minute.toString().padStart(2, '0')}`,
      amount: maintainAmountPer,
      label: `维持段 · ${getTimeOfDayLabel(hour)}`,
    });
    accumulatedAmount += maintainAmountPer;
    currentIndex++;
  }
  
  // 4. 收水段（睡前4小时前的最后补充）
  for (let i = 0; i < windDownCount; i++) {
    // 在睡前4小时前1小时进行最后补充
    const minutesFromWake = 16 * 60 - 4 * 60 - 60; // 起床后11小时
    const totalMinutes = (wakeMinutes + minutesFromWake) % (24 * 60);
    const hour = Math.floor(totalMinutes / 60);
    const minute = totalMinutes % 60;
    
    let amount = windDownAmountPer;
    // 最后一次调整，确保总量准确
    if (currentIndex === totalDrinkCount - 1) {
      amount = totalAmount - accumulatedAmount;
    }
    
    timeSlots.push({
      time: `${hour.toString().padStart(2, '0')}:${minute.toString().padStart(2, '0')}`,
      amount,
      label: `收水段 · ${getTimeOfDayLabel(hour)}`,
    });
    accumulatedAmount += amount;
    currentIndex++;
  }
  
  return timeSlots;
}

/**
 * 格式化时间显示
 */
export function formatTime(time: string): string {
  const [hour, minute] = time.split(':');
  return `${hour}:${minute}`;
}

/**
 * 格式化水量显示
 */
export function formatAmount(amount: number): string {
  if (amount >= 1000) {
    return `${(amount / 1000).toFixed(1)}L`;
  }
  return `${amount}ml`;
}

/**
 * 获取活动水平的中文标签
 */
export function getActivityLevelLabel(level: ActivityLevel): string {
  const labels: Record<ActivityLevel, string> = {
    sedentary: '久坐办公',
    light: '轻度活动',
    moderate: '中度活动',
    intense: '高强度运动',
  };
  return labels[level];
}

/**
 * 获取气候类型的中文标签
 */
export function getClimateLabel(climate: ClimateType): string {
  const labels: Record<ClimateType, string> = {
    cold: '寒冷',
    temperate: '温带',
    subtropical: '亚热带',
    tropical: '热带',
  };
  return labels[climate];
}

/**
 * 获取性别的中文标签
 */
export function getGenderLabel(gender: Gender): string {
  return gender === 'male' ? '男' : '女';
}
