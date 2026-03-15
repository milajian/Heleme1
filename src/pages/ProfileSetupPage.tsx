import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import MainLayout from '@/components/layouts/MainLayout';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Form, FormControl, FormDescription, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form';
import { getUserProfile, upsertUserProfile } from '@/db/api';
import { getActivityLevelLabel, getClimateLabel, calculateDailyWaterIntake } from '@/lib/waterCalculator';
import type { UserProfile, ActivityLevel, ClimateType, Gender } from '@/types/index';
import { toast } from 'sonner';
import { useForm } from 'react-hook-form';
import { Loader2, Save, User } from 'lucide-react';

interface ProfileFormData {
  age: string;
  gender: Gender;
  weight: string;
  height: string;
  activity_level: ActivityLevel;
  climate: ClimateType;
}

export default function ProfileSetupPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [existingProfile, setExistingProfile] = useState<UserProfile | null>(null);
  const [recommendedAmount, setRecommendedAmount] = useState<number | null>(null);

  const form = useForm<ProfileFormData>({
    defaultValues: {
      age: '',
      gender: 'male',
      weight: '',
      height: '',
      activity_level: 'sedentary',
      climate: 'temperate',
    },
  });

  // 加载现有数据
  useEffect(() => {
    const loadProfile = async () => {
      if (!user) return;

      setLoading(true);
      const profile = await getUserProfile(user.id);
      if (profile) {
        setExistingProfile(profile);
        form.reset({
          age: profile.age.toString(),
          gender: profile.gender,
          weight: profile.weight.toString(),
          height: profile.height.toString(),
          activity_level: profile.activity_level,
          climate: profile.climate,
        });
      }
      setLoading(false);
    };

    loadProfile();
  }, [user]);

  // 监听表单变化，计算推荐饮水量
  useEffect(() => {
    const subscription = form.watch((value) => {
      const age = Number.parseInt(value.age || '0');
      const weight = Number.parseFloat(value.weight || '0');
      const height = Number.parseFloat(value.height || '0');

      if (age > 0 && weight > 0 && height > 0 && value.gender && value.activity_level && value.climate) {
        const amount = calculateDailyWaterIntake(
          weight,
          age,
          value.gender as Gender,
          value.activity_level as ActivityLevel,
          value.climate as ClimateType
        );
        setRecommendedAmount(amount);
      } else {
        setRecommendedAmount(null);
      }
    });

    return () => subscription.unsubscribe();
  }, [form.watch]);

  // 提交表单
  const onSubmit = async (data: ProfileFormData) => {
    if (!user) return;

    // 验证数据
    const age = Number.parseInt(data.age);
    const weight = Number.parseFloat(data.weight);
    const height = Number.parseFloat(data.height);

    if (age <= 0 || age >= 150) {
      toast.error('请输入有效的年龄（1-149岁）');
      return;
    }

    if (weight <= 0 || weight >= 500) {
      toast.error('请输入有效的体重（1-499kg）');
      return;
    }

    if (height <= 0 || height >= 300) {
      toast.error('请输入有效的身高（1-299cm）');
      return;
    }

    setSaving(true);
    const result = await upsertUserProfile(user.id, {
      age,
      gender: data.gender,
      weight,
      height,
      activity_level: data.activity_level,
      climate: data.climate,
    });

    setSaving(false);

    if (result) {
      toast.success('基础数据保存成功！');
      // 如果是新建，跳转到创建计划页面
      if (!existingProfile) {
        navigate('/water-plan');
      }
    } else {
      toast.error('保存失败，请重试');
    }
  };

  if (loading) {
    return (
      <MainLayout>
        <div className="max-w-2xl mx-auto">
          <Card>
            <CardContent className="flex items-center justify-center py-12">
              <Loader2 className="h-8 w-8 animate-spin text-primary" />
            </CardContent>
          </Card>
        </div>
      </MainLayout>
    );
  }

  return (
    <MainLayout>
      <div className="max-w-2xl mx-auto">
        <Card className="border-2 shadow-lg">
          <CardHeader>
            <CardTitle className="text-2xl flex items-center">
              <User className="mr-2 h-6 w-6 text-primary" />
              基础数据设置
            </CardTitle>
            <CardDescription>
              请填写您的基础信息，我们将根据这些数据为您计算科学的每日饮水量
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Form {...form}>
              <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
                {/* 年龄和性别 */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <FormField
                    control={form.control}
                    name="age"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>年龄</FormLabel>
                        <FormControl>
                          <Input
                            type="number"
                            placeholder="请输入年龄"
                            {...field}
                          />
                        </FormControl>
                        <FormDescription>岁</FormDescription>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <FormField
                    control={form.control}
                    name="gender"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>性别</FormLabel>
                        <Select onValueChange={field.onChange} value={field.value}>
                          <FormControl>
                            <SelectTrigger>
                              <SelectValue placeholder="请选择性别" />
                            </SelectTrigger>
                          </FormControl>
                          <SelectContent>
                            <SelectItem value="male">男</SelectItem>
                            <SelectItem value="female">女</SelectItem>
                          </SelectContent>
                        </Select>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>

                {/* 体重和身高 */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <FormField
                    control={form.control}
                    name="weight"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>体重</FormLabel>
                        <FormControl>
                          <Input
                            type="number"
                            step="0.1"
                            placeholder="请输入体重"
                            {...field}
                          />
                        </FormControl>
                        <FormDescription>千克（kg）</FormDescription>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <FormField
                    control={form.control}
                    name="height"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>身高</FormLabel>
                        <FormControl>
                          <Input
                            type="number"
                            step="0.1"
                            placeholder="请输入身高"
                            {...field}
                          />
                        </FormControl>
                        <FormDescription>厘米（cm）</FormDescription>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>

                {/* 活动水平 */}
                <FormField
                  control={form.control}
                  name="activity_level"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>活动水平</FormLabel>
                      <Select onValueChange={field.onChange} value={field.value}>
                        <FormControl>
                          <SelectTrigger>
                            <SelectValue placeholder="请选择活动水平" />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          <SelectItem value="sedentary">{getActivityLevelLabel('sedentary')}</SelectItem>
                          <SelectItem value="light">{getActivityLevelLabel('light')}</SelectItem>
                          <SelectItem value="moderate">{getActivityLevelLabel('moderate')}</SelectItem>
                          <SelectItem value="intense">{getActivityLevelLabel('intense')}</SelectItem>
                        </SelectContent>
                      </Select>
                      <FormDescription>
                        描述您的日常活动强度
                      </FormDescription>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                {/* 居住地气候 */}
                <FormField
                  control={form.control}
                  name="climate"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>居住地气候</FormLabel>
                      <Select onValueChange={field.onChange} value={field.value}>
                        <FormControl>
                          <SelectTrigger>
                            <SelectValue placeholder="请选择气候类型" />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          <SelectItem value="cold">{getClimateLabel('cold')}</SelectItem>
                          <SelectItem value="temperate">{getClimateLabel('temperate')}</SelectItem>
                          <SelectItem value="subtropical">{getClimateLabel('subtropical')}</SelectItem>
                          <SelectItem value="tropical">{getClimateLabel('tropical')}</SelectItem>
                        </SelectContent>
                      </Select>
                      <FormDescription>
                        您所在地区的气候类型
                      </FormDescription>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                {/* 推荐饮水量显示 */}
                {recommendedAmount && (
                  <div className="p-4 rounded-xl bg-primary/10 border-2 border-primary/20">
                    <div className="text-center">
                      <div className="text-sm text-muted-foreground mb-2">根据您的数据，建议每日饮水量</div>
                      <div className="text-3xl font-bold text-primary">
                        {recommendedAmount >= 1000
                          ? `${(recommendedAmount / 1000).toFixed(1)}L`
                          : `${recommendedAmount}ml`}
                      </div>
                    </div>
                  </div>
                )}

                {/* 提交按钮 */}
                <div className="flex space-x-4">
                  <Button type="submit" className="flex-1" disabled={saving}>
                    {saving ? (
                      <>
                        <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                        保存中...
                      </>
                    ) : (
                      <>
                        <Save className="mr-2 h-4 w-4" />
                        保存
                      </>
                    )}
                  </Button>
                  {existingProfile && (
                    <Button type="button" variant="outline" onClick={() => navigate('/')}>
                      取消
                    </Button>
                  )}
                </div>
              </form>
            </Form>
          </CardContent>
        </Card>
      </div>
    </MainLayout>
  );
}
