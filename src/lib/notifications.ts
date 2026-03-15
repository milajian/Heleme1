/**
 * 浏览器通知管理工具
 */

// 请求通知权限
export async function requestNotificationPermission(): Promise<boolean> {
  if (!('Notification' in window)) {
    console.warn('此浏览器不支持桌面通知');
    return false;
  }

  if (Notification.permission === 'granted') {
    return true;
  }

  if (Notification.permission !== 'denied') {
    const permission = await Notification.requestPermission();
    return permission === 'granted';
  }

  return false;
}

// 检查通知权限状态
export function checkNotificationPermission(): 'granted' | 'denied' | 'default' | 'unsupported' {
  if (!('Notification' in window)) {
    return 'unsupported';
  }
  return Notification.permission;
}

// 发送通知
export function sendNotification(title: string, options?: NotificationOptions): Notification | null {
  if (!('Notification' in window)) {
    console.warn('此浏览器不支持桌面通知');
    return null;
  }

  if (Notification.permission !== 'granted') {
    console.warn('没有通知权限');
    return null;
  }

  const defaultOptions: NotificationOptions = {
    icon: '/icon-192.png',
    badge: '/icon-192.png',
    requireInteraction: false,
    ...options,
  };

  return new Notification(title, defaultOptions);
}

// 发送喝水提醒
export function sendWaterReminder(amount: number, timeLabel?: string): Notification | null {
  const title = '💧 喝水提醒';
  const body = timeLabel 
    ? `${timeLabel}到了，该喝水啦！建议饮水量：${amount}ml`
    : `该喝水啦！建议饮水量：${amount}ml`;

  return sendNotification(title, {
    body,
    tag: 'water-reminder',
  });
}

// 定时提醒管理器
export class WaterReminderScheduler {
  private timers: Map<string, number> = new Map();

  // 添加提醒
  schedule(id: string, time: Date, amount: number, timeLabel?: string): void {
    // 清除已存在的定时器
    this.cancel(id);

    const now = new Date();
    const delay = time.getTime() - now.getTime();

    if (delay <= 0) {
      // 时间已过，不设置提醒
      return;
    }

    const timer = window.setTimeout(() => {
      sendWaterReminder(amount, timeLabel);
      this.timers.delete(id);
    }, delay);

    this.timers.set(id, timer);
  }

  // 取消提醒
  cancel(id: string): void {
    const timer = this.timers.get(id);
    if (timer !== undefined) {
      window.clearTimeout(timer);
      this.timers.delete(id);
    }
  }

  // 取消所有提醒
  cancelAll(): void {
    for (const timer of this.timers.values()) {
      window.clearTimeout(timer);
    }
    this.timers.clear();
  }

  // 获取活动提醒数量
  getActiveCount(): number {
    return this.timers.size;
  }
}

// 全局提醒调度器实例
export const reminderScheduler = new WaterReminderScheduler();
