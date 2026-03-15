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
 * 分为三个阶段：启动杯（早晨大量补水）、主喝水段（均匀分配）、收水段（逐渐减少）
 */
export function generateWaterPlan(wakeTime: string, totalAmount: number): WaterTimeSlot[] {
  const [wakeHour, wakeMinute] = wakeTime.split(':').map(Number);
  
  // 计算起床时间的分钟数（从0:00开始）
  const wakeMinutes = wakeHour * 60 + wakeMinute;
  
  // 假设睡前2小时停止喝水，一般睡眠时间为起床后16小时
  const sleepMinutes = (wakeMinutes + 16 * 60) % (24 * 60);
  const stopDrinkingMinutes = (sleepMinutes - 2 * 60 + 24 * 60) % (24 * 60);
  
  // 计算活动时间（分钟）
  let activeMinutes: number;
  if (stopDrinkingMinutes > wakeMinutes) {
    activeMinutes = stopDrinkingMinutes - wakeMinutes;
  } else {
    activeMinutes = (24 * 60 - wakeMinutes) + stopDrinkingMinutes;
  }
  
  // 根据活动时间决定喝水次数（每1.5-2小时一次）
  const drinkCount = Math.max(6, Math.min(10, Math.floor(activeMinutes / 90)));
  
  // 三阶段水量分配策略
  // 1. 启动杯：第一杯占总量的18%（补充夜间流失）
  // 2. 收水段：最后2杯，每杯占总量的10%（避免影响睡眠）
  // 3. 主喝水段：中间部分均匀分配剩余水量
  
  const startupAmount = Math.round(totalAmount * 0.18 / 50) * 50; // 启动杯
  const windDownCount = Math.min(2, drinkCount - 1); // 收水段次数
  const windDownAmountPer = Math.round(totalAmount * 0.10 / 50) * 50; // 每次收水量
  const windDownTotalAmount = windDownAmountPer * windDownCount;
  
  // 主喝水段剩余水量和次数
  const mainDrinkCount = drinkCount - 1 - windDownCount;
  const mainDrinkTotalAmount = totalAmount - startupAmount - windDownTotalAmount;
  const mainDrinkAmountPer = mainDrinkCount > 0 
    ? Math.round(mainDrinkTotalAmount / mainDrinkCount / 50) * 50 
    : 0;
  
  // 生成喝水时间点
  const timeSlots: WaterTimeSlot[] = [];
  const interval = Math.floor(activeMinutes / drinkCount);
  
  // 时间段标签
  const getTimeLabel = (hour: number, index: number, total: number): string => {
    if (index === 0) return '启动杯';
    if (index >= total - windDownCount) return '收水段';
    if (hour >= 6 && hour < 9) return '早晨';
    if (hour >= 9 && hour < 12) return '上午';
    if (hour >= 12 && hour < 14) return '午间';
    if (hour >= 14 && hour < 17) return '下午';
    if (hour >= 17 && hour < 19) return '傍晚';
    if (hour >= 19 && hour < 22) return '晚间';
    return '深夜';
  };
  
  let accumulatedAmount = 0;
  
  for (let i = 0; i < drinkCount; i++) {
    const minutesFromWake = i * interval + (i === 0 ? 0 : 30); // 第一次起床后立即喝，之后间隔
    const totalMinutes = (wakeMinutes + minutesFromWake) % (24 * 60);
    const hour = Math.floor(totalMinutes / 60);
    const minute = totalMinutes % 60;
    
    // 根据阶段分配水量
    let amount: number;
    if (i === 0) {
      // 启动杯
      amount = startupAmount;
    } else if (i >= drinkCount - windDownCount) {
      // 收水段
      amount = windDownAmountPer;
    } else {
      // 主喝水段
      amount = mainDrinkAmountPer;
    }
    
    accumulatedAmount += amount;
    
    // 最后一次调整，确保总量准确
    if (i === drinkCount - 1) {
      amount = amount + (totalAmount - accumulatedAmount);
    }
    
    timeSlots.push({
      time: `${hour.toString().padStart(2, '0')}:${minute.toString().padStart(2, '0')}`,
      amount,
      label: getTimeLabel(hour, i, drinkCount),
    });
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
