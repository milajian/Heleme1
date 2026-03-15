import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import MainLayout from '@/components/layouts/MainLayout';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import {
  getUserProfile,
  getActiveWaterPlan,
  createWaterPlan,
  getWaterRecordsByDate,
  createWaterRecords,
  completeWaterRecord,
  uncompleteWaterRecord,
} from '@/db/api';
import { calculateDailyWaterIntake, generateWaterPlan, formatAmount, formatTime } from '@/lib/waterCalculator';
import type { UserProfile, WaterPlan, WaterRecord, WaterTimeSlot } from '@/types/index';
import { toast } from 'sonner';
import { Loader2, Clock, Droplets, CheckCircle2, Circle, Plus, RefreshCw } from 'lucide-react';

export default function WaterPlanPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);
  const [activePlan, setActivePlan] = useState<WaterPlan | null>(null);
  const [todayRecords, setTodayRecords] = useState<WaterRecord[]>([]);
  const [wakeTime, setWakeTime] = useState('07:00');
  const [previewPlan, setPreviewPlan] = useState<WaterTimeSlot[] | null>(null);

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

      // 如果有活动计划，设置起床时间
      if (plan) {
        setWakeTime(plan.wake_time);
      }
    } catch (error) {
      console.error('加载数据失败:', error);
      toast.error('加载数据失败');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [user]);

  // 生成预览计划
  const handlePreview = () => {
    if (!userProfile) {
      toast.error('请先设置基础数据');
      navigate('/profile-setup');
      return;
    }

    const totalAmount = calculateDailyWaterIntake(
      userProfile.weight,
      userProfile.age,
      userProfile.gender,
      userProfile.activity_level,
      userProfile.climate
    );

    const plan = generateWaterPlan(wakeTime, totalAmount);
    setPreviewPlan(plan);
  };

  // 创建计划
  const handleCreatePlan = async () => {
    if (!user || !userProfile || !previewPlan) return;

    setCreating(true);
    try {
      const totalAmount = calculateDailyWaterIntake(
        userProfile.weight,
        userProfile.age,
        userProfile.gender,
        userProfile.activity_level,
        userProfile.climate
      );

      // 创建喝水计划
      const plan = await createWaterPlan(user.id, wakeTime, totalAmount, previewPlan);

      if (!plan) {
        toast.error('创建计划失败');
        setCreating(false);
        return;
      }

      // 创建今日喝水记录
      const today = getTodayDate();
      const records = previewPlan.map((slot) => {
        const [hours, minutes] = slot.time.split(':').map(Number);
        const scheduledTime = new Date();
        scheduledTime.setHours(hours, minutes, 0, 0);

        return {
          user_id: user.id,
          plan_id: plan.id,
          scheduled_time: scheduledTime.toISOString(),
          amount: slot.amount,
          record_date: today,
        };
      });

      const success = await createWaterRecords(records);

      if (success) {
        toast.success('喝水计划创建成功！');
        loadData();
        setPreviewPlan(null);
      } else {
        toast.error('创建记录失败');
      }
    } catch (error) {
      console.error('创建计划失败:', error);
      toast.error('创建计划失败');
    } finally {
      setCreating(false);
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

  if (loading) {
    return (
      <MainLayout>
        <div className="max-w-4xl mx-auto space-y-6">
          <Skeleton className="h-64 w-full bg-muted" />
          <Skeleton className="h-96 w-full bg-muted" />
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
              <CardTitle className="text-2xl">请先设置基础数据</CardTitle>
              <CardDescription>
                我们需要您的基础信息来生成个性化的喝水计划
              </CardDescription>
            </CardHeader>
            <CardContent className="flex justify-center">
              <Button onClick={() => navigate('/profile-setup')}>
                前往设置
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
        {/* 创建/更新计划 */}
        <Card className="border-2 shadow-lg">
          <CardHeader>
            <CardTitle className="text-2xl flex items-center">
              <Clock className="mr-2 h-6 w-6 text-primary" />
              {activePlan ? '更新喝水计划' : '创建喝水计划'}
            </CardTitle>
            <CardDescription>
              设置您的起床时间，我们将为您生成科学的喝水时间安排
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            <div className="space-y-2">
              <Label htmlFor="wake-time">起床时间</Label>
              <div className="flex space-x-4">
                <Input
                  id="wake-time"
                  type="time"
                  value={wakeTime}
                  onChange={(e) => setWakeTime(e.target.value)}
                  className="flex-1"
                />
                <Button onClick={handlePreview} variant="outline">
                  <RefreshCw className="mr-2 h-4 w-4" />
                  预览计划
                </Button>
              </div>
            </div>

            {/* 预览计划 */}
            {previewPlan && (
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="text-lg font-semibold">计划预览</h3>
                  <Badge variant="secondary">
                    共 {previewPlan.length} 次 · {formatAmount(previewPlan.reduce((sum, s) => sum + s.amount, 0))}
                  </Badge>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {previewPlan.map((slot, index) => (
                    <div
                      key={index}
                      className="flex items-center justify-between p-4 rounded-xl border-2 bg-card"
                    >
                      <div className="flex items-center space-x-3">
                        <div className="flex items-center justify-center w-10 h-10 rounded-full bg-primary/10 text-primary font-semibold">
                          {index + 1}
                        </div>
                        <div>
                          <div className="font-medium">{formatTime(slot.time)}</div>
                          {slot.label && (
                            <div className="text-xs text-muted-foreground">{slot.label}</div>
                          )}
                        </div>
                      </div>
                      <div className="text-lg font-semibold text-primary">
                        {formatAmount(slot.amount)}
                      </div>
                    </div>
                  ))}
                </div>

                <Button onClick={handleCreatePlan} className="w-full" disabled={creating}>
                  {creating ? (
                    <>
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      创建中...
                    </>
                  ) : (
                    <>
                      <Plus className="mr-2 h-4 w-4" />
                      {activePlan ? '更新计划' : '创建计划'}
                    </>
                  )}
                </Button>
              </div>
            )}
          </CardContent>
        </Card>

        {/* 今日喝水记录 */}
        {activePlan && todayRecords.length > 0 && (
          <Card className="border-2">
            <CardHeader>
              <div className="flex items-center justify-between">
                <CardTitle className="flex items-center">
                  <Droplets className="mr-2 h-5 w-5 text-primary" />
                  今日喝水记录
                </CardTitle>
                <Badge variant="secondary">
                  {todayRecords.filter((r) => r.completed).length} / {todayRecords.length}
                </Badge>
              </div>
            </CardHeader>
            <CardContent>
              <div className="space-y-3">
                {todayRecords.map((record) => {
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
                      <div className="flex items-center space-x-2">
                        {record.completed && record.actual_time && (
                          <Badge variant="secondary">
                            已完成
                          </Badge>
                        )}
                        {!record.completed && isPast && (
                          <Badge variant="outline" className="text-muted-foreground">
                            已过期
                          </Badge>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </CardContent>
          </Card>
        )}
      </div>
    </MainLayout>
  );
}
