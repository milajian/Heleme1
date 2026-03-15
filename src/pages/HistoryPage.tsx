import { useEffect, useState } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import MainLayout from '@/components/layouts/MainLayout';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { getWaterRecordsByDateRange, getStatsForDateRange } from '@/db/api';
import { formatAmount } from '@/lib/waterCalculator';
import type { WaterRecord, DailyStats } from '@/types/index';
import { Calendar, TrendingUp, Droplets, CheckCircle2 } from 'lucide-react';

export default function HistoryPage() {
  const { user } = useAuth();
  const [loading, setLoading] = useState(true);
  const [records, setRecords] = useState<WaterRecord[]>([]);
  const [stats, setStats] = useState<DailyStats[]>([]);
  const [dateRange, setDateRange] = useState<'week' | 'month'>('week');

  // 获取日期范围
  const getDateRange = (range: 'week' | 'month') => {
    const today = new Date();
    const endDate = today.toISOString().split('T')[0];
    
    const startDate = new Date(today);
    if (range === 'week') {
      startDate.setDate(today.getDate() - 6);
    } else {
      startDate.setDate(today.getDate() - 29);
    }
    
    return {
      startDate: startDate.toISOString().split('T')[0],
      endDate,
    };
  };

  // 加载数据
  const loadData = async () => {
    if (!user) return;

    setLoading(true);
    try {
      const { startDate, endDate } = getDateRange(dateRange);
      const [recordsData, statsData] = await Promise.all([
        getWaterRecordsByDateRange(user.id, startDate, endDate),
        getStatsForDateRange(user.id, startDate, endDate),
      ]);

      setRecords(recordsData);
      setStats(statsData);
    } catch (error) {
      console.error('加载历史数据失败:', error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [user, dateRange]);

  // 按日期分组记录
  const recordsByDate = records.reduce((acc, record) => {
    const date = record.record_date;
    if (!acc[date]) {
      acc[date] = [];
    }
    acc[date].push(record);
    return acc;
  }, {} as Record<string, WaterRecord[]>);

  // 计算总体统计
  const totalStats = stats.reduce(
    (acc, stat) => ({
      totalScheduled: acc.totalScheduled + stat.total_scheduled,
      totalCompleted: acc.totalCompleted + stat.total_completed,
      totalAmount: acc.totalAmount + stat.total_amount,
      completedAmount: acc.completedAmount + stat.completed_amount,
    }),
    { totalScheduled: 0, totalCompleted: 0, totalAmount: 0, completedAmount: 0 }
  );

  const avgCompletionRate = stats.length > 0
    ? stats.reduce((sum, s) => sum + s.completion_rate, 0) / stats.length
    : 0;

  if (loading) {
    return (
      <MainLayout>
        <div className="max-w-4xl mx-auto space-y-6">
          <Skeleton className="h-48 w-full bg-muted" />
          <Skeleton className="h-96 w-full bg-muted" />
        </div>
      </MainLayout>
    );
  }

  return (
    <MainLayout>
      <div className="max-w-4xl mx-auto space-y-6">
        {/* 标题和时间范围选择 */}
        <div className="flex items-center justify-between">
          <h1 className="text-3xl font-bold flex items-center">
            <Calendar className="mr-3 h-8 w-8 text-primary" />
            历史记录
          </h1>
          <Tabs value={dateRange} onValueChange={(v) => setDateRange(v as 'week' | 'month')}>
            <TabsList>
              <TabsTrigger value="week">最近7天</TabsTrigger>
              <TabsTrigger value="month">最近30天</TabsTrigger>
            </TabsList>
          </Tabs>
        </div>

        {/* 总体统计 */}
        <Card className="border-2 shadow-lg">
          <CardHeader>
            <CardTitle className="flex items-center">
              <TrendingUp className="mr-2 h-5 w-5 text-primary" />
              总体统计
            </CardTitle>
            <CardDescription>
              {dateRange === 'week' ? '最近7天' : '最近30天'}的饮水数据汇总
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              <div className="text-center p-4 rounded-xl bg-primary/10">
                <div className="text-2xl font-bold text-primary">{totalStats.totalScheduled}</div>
                <div className="text-xs text-muted-foreground mt-1">计划次数</div>
              </div>
              <div className="text-center p-4 rounded-xl bg-secondary/10">
                <div className="text-2xl font-bold text-secondary">{totalStats.totalCompleted}</div>
                <div className="text-xs text-muted-foreground mt-1">完成次数</div>
              </div>
              <div className="text-center p-4 rounded-xl bg-accent/20">
                <div className="text-2xl font-bold">{Math.round(avgCompletionRate)}%</div>
                <div className="text-xs text-muted-foreground mt-1">平均完成率</div>
              </div>
              <div className="text-center p-4 rounded-xl bg-chart-3/10">
                <div className="text-2xl font-bold text-chart-3">
                  {formatAmount(totalStats.completedAmount)}
                </div>
                <div className="text-xs text-muted-foreground mt-1">总饮水量</div>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* 每日统计 */}
        {stats.length > 0 ? (
          <Card className="border-2">
            <CardHeader>
              <CardTitle className="flex items-center">
                <Droplets className="mr-2 h-5 w-5 text-primary" />
                每日详情
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                {stats
                  .sort((a, b) => b.date.localeCompare(a.date))
                  .map((stat) => {
                    const date = new Date(stat.date);
                    const dateStr = date.toLocaleDateString('zh-CN', {
                      month: 'long',
                      day: 'numeric',
                      weekday: 'short',
                    });
                    const isToday = stat.date === new Date().toISOString().split('T')[0];

                    return (
                      <div
                        key={stat.date}
                        className="p-4 rounded-xl border-2 bg-card hover:border-primary/50 transition-colors"
                      >
                        <div className="flex items-center justify-between mb-3">
                          <div className="flex items-center space-x-2">
                            <span className="font-semibold">{dateStr}</span>
                            {isToday && (
                              <Badge variant="secondary" className="text-xs">
                                今天
                              </Badge>
                            )}
                          </div>
                          <Badge
                            variant={stat.completion_rate >= 80 ? 'default' : 'outline'}
                            className={stat.completion_rate >= 80 ? 'bg-primary' : ''}
                          >
                            {Math.round(stat.completion_rate)}%
                          </Badge>
                        </div>

                        <div className="grid grid-cols-3 gap-4 text-sm">
                          <div>
                            <div className="text-muted-foreground">完成情况</div>
                            <div className="font-medium mt-1">
                              {stat.total_completed} / {stat.total_scheduled}
                            </div>
                          </div>
                          <div>
                            <div className="text-muted-foreground">计划量</div>
                            <div className="font-medium mt-1">{formatAmount(stat.total_amount)}</div>
                          </div>
                          <div>
                            <div className="text-muted-foreground">完成量</div>
                            <div className="font-medium mt-1 text-primary">
                              {formatAmount(stat.completed_amount)}
                            </div>
                          </div>
                        </div>

                        {/* 显示该日期的记录 */}
                        {recordsByDate[stat.date] && (
                          <div className="mt-3 pt-3 border-t">
                            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-2">
                              {recordsByDate[stat.date].map((record: WaterRecord) => {
                                const time = new Date(record.scheduled_time);
                                const timeStr = `${time.getHours().toString().padStart(2, '0')}:${time.getMinutes().toString().padStart(2, '0')}`;
                                
                                return (
                                  <div
                                    key={record.id}
                                    className={`flex items-center space-x-2 p-2 rounded-lg text-xs ${
                                      record.completed
                                        ? 'bg-primary/10 text-primary'
                                        : 'bg-muted text-muted-foreground'
                                    }`}
                                  >
                                    {record.completed ? (
                                      <CheckCircle2 className="h-3 w-3" />
                                    ) : (
                                      <div className="h-3 w-3 rounded-full border-2" />
                                    )}
                                    <span>{timeStr}</span>
                                  </div>
                                );
                              })}
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })}
              </div>
            </CardContent>
          </Card>
        ) : (
          <Card className="border-2">
            <CardContent className="text-center py-12">
              <div className="text-6xl mb-4">📊</div>
              <p className="text-muted-foreground">暂无历史记录</p>
            </CardContent>
          </Card>
        )}
      </div>
    </MainLayout>
  );
}
