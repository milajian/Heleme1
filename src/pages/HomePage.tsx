import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import MainLayout from '@/components/layouts/MainLayout';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Progress } from '@/components/ui/progress';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { getUserProfile, getActiveWaterPlan, getWaterRecordsByDate, completeWaterRecord, uncompleteWaterRecord } from '@/db/api';
import { formatAmount, formatTime } from '@/lib/waterCalculator';
import { checkNotificationPermission, requestNotificationPermission, reminderScheduler } from '@/lib/notifications';
import type { UserProfile, WaterPlan, WaterRecord } from '@/types/index';
import { toast } from 'sonner';
import { Droplets, Settings, Bell, BellOff, CheckCircle2, Circle, Clock } from 'lucide-react';

export default function HomePage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);
  const [activePlan, setActivePlan] = useState<WaterPlan | null>(null);
  const [todayRecords, setTodayRecords] = useState<WaterRecord[]>([]);
  const [notificationPermission, setNotificationPermission] = useState<string>('default');

  // 获取今天的日期字符串
  const getTodayDate = () => {
    const today = new Date();
    return today.toISOString().split('T')[0];
  };

  // 加载数据
  const loadData = async () => {
    if (!user) return;

    setLoading(true);
    try {
      const [profile, plan, records] = await Promise.all([
        getUserProfile(user.id),
        getActiveWaterPlan(user.id),
        getWaterRecordsByDate(user.id, getTodayDate()),
      ]);

      setUserProfile(profile);
      setActivePlan(plan);
      setTodayRecords(records);
    } catch (error) {
      console.error('加载数据失败:', error);
      toast.error('加载数据失败');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
    setNotificationPermission(checkNotificationPermission());
  }, [user]);

  // 请求通知权限
  const handleRequestNotification = async () => {
    const granted = await requestNotificationPermission();
    if (granted) {
      toast.success('通知权限已开启');
      setNotificationPermission('granted');
    } else {
      toast.error('通知权限被拒绝');
      setNotificationPermission('denied');
    }
  };

  // 切换记录完成状态
  const handleToggleRecord = async (record: WaterRecord) => {
    const success = record.completed
      ? await uncompleteWaterRecord(record.id)
      : await completeWaterRecord(record.id);

    if (success) {
      toast.success(record.completed ? '已取消完成' : '已标记完成');
      loadData();
    } else {
      toast.error('操作失败');
    }
  };

  // 计算统计数据
  const stats = {
    totalScheduled: todayRecords.length,
    totalCompleted: todayRecords.filter((r) => r.completed).length,
    totalAmount: todayRecords.reduce((sum, r) => sum + r.amount, 0),
    completedAmount: todayRecords.filter((r) => r.completed).reduce((sum, r) => sum + r.amount, 0),
  };

  const completionRate = stats.totalScheduled > 0 ? (stats.totalCompleted / stats.totalScheduled) * 100 : 0;

  if (loading) {
    return (
      <MainLayout>
        <div className="max-w-4xl mx-auto space-y-6">
          <Skeleton className="h-48 w-full bg-muted" />
          <Skeleton className="h-64 w-full bg-muted" />
        </div>
      </MainLayout>
    );
  }

  // 如果没有基础数据，引导用户设置
  if (!userProfile) {
    return (
      <MainLayout>
        <div className="max-w-2xl mx-auto">
          <Card className="border-2">
            <CardHeader className="text-center">
              <div className="mx-auto mb-4 text-6xl">💧</div>
              <CardTitle className="text-2xl">欢迎使用喝水提醒工具</CardTitle>
              <CardDescription>
                让我们先设置您的基础数据，以便为您生成个性化的喝水计划
              </CardDescription>
            </CardHeader>
            <CardContent className="flex justify-center">
              <Button size="lg" onClick={() => navigate('/profile-setup')}>
                <Settings className="mr-2 h-5 w-5" />
                开始设置
              </Button>
            </CardContent>
          </Card>
        </div>
      </MainLayout>
    );
  }

  // 如果没有活动计划，引导用户创建
  if (!activePlan) {
    return (
      <MainLayout>
        <div className="max-w-2xl mx-auto">
          <Card className="border-2">
            <CardHeader className="text-center">
              <div className="mx-auto mb-4 text-6xl">⏰</div>
              <CardTitle className="text-2xl">创建今日喝水计划</CardTitle>
              <CardDescription>
                请设置您今天的起床时间，我们将为您生成科学的喝水计划
              </CardDescription>
            </CardHeader>
            <CardContent className="flex justify-center">
              <Button size="lg" onClick={() => navigate('/water-plan')}>
                <Clock className="mr-2 h-5 w-5" />
                创建计划
              </Button>
            </CardContent>
          </Card>
        </div>
      </MainLayout>
    );
  }

  return (
    <MainLayout>
      <div className="max-w-4xl mx-auto space-y-6">
        {/* 今日进度卡片 */}
        <Card className="border-2 shadow-lg">
          <CardHeader>
            <div className="flex items-center justify-between">
              <div>
                <CardTitle className="text-2xl flex items-center">
                  <Droplets className="mr-2 h-6 w-6 text-primary" />
                  今日饮水进度
                </CardTitle>
                <CardDescription className="mt-2">
                  {new Date().toLocaleDateString('zh-CN', { 
                    year: 'numeric', 
                    month: 'long', 
                    day: 'numeric',
                    weekday: 'long' 
                  })}
                </CardDescription>
              </div>
              {notificationPermission !== 'granted' && (
                <Button variant="outline" size="sm" onClick={handleRequestNotification}>
                  <Bell className="mr-2 h-4 w-4" />
                  开启提醒
                </Button>
              )}
              {notificationPermission === 'granted' && (
                <Badge variant="secondary" className="flex items-center space-x-1">
                  <Bell className="h-3 w-3" />
                  <span>提醒已开启</span>
                </Badge>
              )}
            </div>
          </CardHeader>
          <CardContent className="space-y-6">
            {/* 进度条 */}
            <div className="space-y-2">
              <div className="flex justify-between text-sm">
                <span className="text-muted-foreground">完成进度</span>
                <span className="font-medium">{Math.round(completionRate)}%</span>
              </div>
              <Progress value={completionRate} className="h-3" />
            </div>

            {/* 统计数据 */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              <div className="text-center p-4 rounded-xl bg-primary/10">
                <div className="text-2xl font-bold text-primary">{stats.totalScheduled}</div>
                <div className="text-xs text-muted-foreground mt-1">计划次数</div>
              </div>
              <div className="text-center p-4 rounded-xl bg-secondary/10">
                <div className="text-2xl font-bold text-secondary">{stats.totalCompleted}</div>
                <div className="text-xs text-muted-foreground mt-1">已完成</div>
              </div>
              <div className="text-center p-4 rounded-xl bg-accent/20">
                <div className="text-2xl font-bold">{formatAmount(stats.totalAmount)}</div>
                <div className="text-xs text-muted-foreground mt-1">计划总量</div>
              </div>
              <div className="text-center p-4 rounded-xl bg-chart-3/10">
                <div className="text-2xl font-bold text-chart-3">{formatAmount(stats.completedAmount)}</div>
                <div className="text-xs text-muted-foreground mt-1">已完成量</div>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* 今日喝水计划 */}
        <Card className="border-2">
          <CardHeader>
            <div className="flex items-center justify-between">
              <CardTitle className="flex items-center">
                <Clock className="mr-2 h-5 w-5 text-primary" />
                今日喝水计划
              </CardTitle>
              <Button variant="outline" size="sm" onClick={() => navigate('/water-plan')}>
                查看详情
              </Button>
            </div>
          </CardHeader>
          <CardContent>
            {todayRecords.length === 0 ? (
              <div className="text-center py-8 text-muted-foreground">
                <p>暂无今日喝水记录</p>
                <Button className="mt-4" onClick={() => navigate('/water-plan')}>
                  创建今日计划
                </Button>
              </div>
            ) : (
              <div className="space-y-3">
                {todayRecords.slice(0, 5).map((record) => {
                  const scheduledTime = new Date(record.scheduled_time);
                  const timeStr = `${scheduledTime.getHours().toString().padStart(2, '0')}:${scheduledTime.getMinutes().toString().padStart(2, '0')}`;
                  const isPast = scheduledTime < new Date();

                  return (
                    <div
                      key={record.id}
                      className={`flex items-center justify-between p-4 rounded-xl border-2 transition-all ${
                        record.completed
                          ? 'bg-primary/5 border-primary/20'
                          : isPast
                          ? 'bg-muted/50 border-muted'
                          : 'bg-card border-border hover:border-primary/50'
                      }`}
                    >
                      <div className="flex items-center space-x-4">
                        <Button
                          variant="ghost"
                          size="sm"
                          className="h-8 w-8 p-0"
                          onClick={() => handleToggleRecord(record)}
                        >
                          {record.completed ? (
                            <CheckCircle2 className="h-6 w-6 text-primary" />
                          ) : (
                            <Circle className="h-6 w-6 text-muted-foreground" />
                          )}
                        </Button>
                        <div>
                          <div className="font-medium">{timeStr}</div>
                          <div className="text-sm text-muted-foreground">
                            {formatAmount(record.amount)}
                          </div>
                        </div>
                      </div>
                      {record.completed && record.actual_time && (
                        <Badge variant="secondary">
                          已完成
                        </Badge>
                      )}
                    </div>
                  );
                })}
                {todayRecords.length > 5 && (
                  <Button
                    variant="outline"
                    className="w-full"
                    onClick={() => navigate('/water-plan')}
                  >
                    查看全部 {todayRecords.length} 条记录
                  </Button>
                )}
              </div>
            )}
          </CardContent>
        </Card>

        {/* 快捷操作 */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <Card className="border-2 hover:border-primary/50 transition-colors cursor-pointer" onClick={() => navigate('/profile-setup')}>
            <CardHeader>
              <CardTitle className="text-lg flex items-center">
                <Settings className="mr-2 h-5 w-5" />
                基础数据设置
              </CardTitle>
              <CardDescription>
                更新您的个人信息以优化喝水计划
              </CardDescription>
            </CardHeader>
          </Card>

          <Card className="border-2 hover:border-primary/50 transition-colors cursor-pointer" onClick={() => navigate('/history')}>
            <CardHeader>
              <CardTitle className="text-lg flex items-center">
                <Droplets className="mr-2 h-5 w-5" />
                历史记录
              </CardTitle>
              <CardDescription>
                查看您的饮水历史和统计数据
              </CardDescription>
            </CardHeader>
          </Card>
        </div>
      </div>
    </MainLayout>
  );
}
