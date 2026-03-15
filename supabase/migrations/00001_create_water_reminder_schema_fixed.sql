-- 创建用户角色枚举
CREATE TYPE public.user_role AS ENUM ('user', 'admin');

-- 创建活动水平枚举
CREATE TYPE public.activity_level AS ENUM ('sedentary', 'light', 'moderate', 'intense');

-- 创建气候类型枚举
CREATE TYPE public.climate_type AS ENUM ('cold', 'temperate', 'subtropical', 'tropical');

-- 创建用户资料表
CREATE TABLE public.profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  username text UNIQUE,
  role public.user_role NOT NULL DEFAULT 'user'::public.user_role,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- 创建用户基础数据表
CREATE TABLE public.user_profiles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  age int NOT NULL CHECK (age > 0 AND age < 150),
  gender text NOT NULL CHECK (gender IN ('male', 'female')),
  weight numeric(5,2) NOT NULL CHECK (weight > 0 AND weight < 500),
  height numeric(5,2) NOT NULL CHECK (height > 0 AND height < 300),
  activity_level public.activity_level NOT NULL,
  climate public.climate_type NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(user_id)
);

-- 创建喝水计划表
CREATE TABLE public.water_plans (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  wake_time time NOT NULL,
  total_amount int NOT NULL CHECK (total_amount > 0),
  plan_data jsonb NOT NULL,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- 创建喝水记录表
CREATE TABLE public.water_records (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  plan_id uuid REFERENCES public.water_plans(id) ON DELETE SET NULL,
  scheduled_time timestamptz NOT NULL,
  actual_time timestamptz,
  amount int NOT NULL CHECK (amount > 0),
  completed boolean NOT NULL DEFAULT false,
  record_date date NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- 创建索引
CREATE INDEX idx_water_plans_user_id ON public.water_plans(user_id);
CREATE INDEX idx_water_plans_active ON public.water_plans(user_id, is_active);
CREATE INDEX idx_water_records_user_id ON public.water_records(user_id);
CREATE INDEX idx_water_records_date ON public.water_records(user_id, record_date);

-- 创建更新时间触发器函数
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- 为需要的表添加更新时间触发器
CREATE TRIGGER update_profiles_updated_at BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_user_profiles_updated_at BEFORE UPDATE ON public.user_profiles
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_water_plans_updated_at BEFORE UPDATE ON public.water_plans
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- 创建用户同步函数
CREATE OR REPLACE FUNCTION handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  user_count int;
  extracted_username text;
BEGIN
  SELECT COUNT(*) INTO user_count FROM profiles;
  
  -- 从邮箱中提取用户名（去掉@miaoda.com）
  extracted_username := split_part(NEW.email, '@', 1);
  
  INSERT INTO public.profiles (id, username, role)
  VALUES (
    NEW.id,
    extracted_username,
    CASE WHEN user_count = 0 THEN 'admin'::public.user_role ELSE 'user'::public.user_role END
  );
  RETURN NEW;
END;
$$;

-- 创建用户确认触发器
DROP TRIGGER IF EXISTS on_auth_user_confirmed ON auth.users;
CREATE TRIGGER on_auth_user_confirmed
  AFTER UPDATE ON auth.users
  FOR EACH ROW
  WHEN (OLD.confirmed_at IS NULL AND NEW.confirmed_at IS NOT NULL)
  EXECUTE FUNCTION handle_new_user();

-- 创建管理员检查函数
CREATE OR REPLACE FUNCTION is_admin(uid uuid)
RETURNS boolean LANGUAGE sql SECURITY DEFINER AS $$
  SELECT EXISTS (
    SELECT 1 FROM profiles p
    WHERE p.id = uid AND p.role = 'admin'::user_role
  );
$$;

-- RLS策略 - profiles表
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

CREATE POLICY "管理员可以查看所有用户资料" ON public.profiles
  FOR SELECT TO authenticated USING (is_admin(auth.uid()));

CREATE POLICY "用户可以查看自己的资料" ON public.profiles
  FOR SELECT TO authenticated USING (auth.uid() = id);

CREATE POLICY "管理员可以更新所有用户资料" ON public.profiles
  FOR UPDATE TO authenticated USING (is_admin(auth.uid()));

CREATE POLICY "用户可以更新自己的资料（除角色外）" ON public.profiles
  FOR UPDATE TO authenticated USING (auth.uid() = id)
  WITH CHECK (role IS NOT DISTINCT FROM (SELECT role FROM profiles WHERE id = auth.uid()));

-- RLS策略 - user_profiles表
ALTER TABLE public.user_profiles ENABLE ROW LEVEL SECURITY;

CREATE POLICY "用户可以查看自己的基础数据" ON public.user_profiles
  FOR SELECT TO authenticated USING (auth.uid() = user_id);

CREATE POLICY "用户可以插入自己的基础数据" ON public.user_profiles
  FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);

CREATE POLICY "用户可以更新自己的基础数据" ON public.user_profiles
  FOR UPDATE TO authenticated USING (auth.uid() = user_id);

-- RLS策略 - water_plans表
ALTER TABLE public.water_plans ENABLE ROW LEVEL SECURITY;

CREATE POLICY "用户可以查看自己的喝水计划" ON public.water_plans
  FOR SELECT TO authenticated USING (auth.uid() = user_id);

CREATE POLICY "用户可以插入自己的喝水计划" ON public.water_plans
  FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);

CREATE POLICY "用户可以更新自己的喝水计划" ON public.water_plans
  FOR UPDATE TO authenticated USING (auth.uid() = user_id);

CREATE POLICY "用户可以删除自己的喝水计划" ON public.water_plans
  FOR DELETE TO authenticated USING (auth.uid() = user_id);

-- RLS策略 - water_records表
ALTER TABLE public.water_records ENABLE ROW LEVEL SECURITY;

CREATE POLICY "用户可以查看自己的喝水记录" ON public.water_records
  FOR SELECT TO authenticated USING (auth.uid() = user_id);

CREATE POLICY "用户可以插入自己的喝水记录" ON public.water_records
  FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);

CREATE POLICY "用户可以更新自己的喝水记录" ON public.water_records
  FOR UPDATE TO authenticated USING (auth.uid() = user_id);

CREATE POLICY "用户可以删除自己的喝水记录" ON public.water_records
  FOR DELETE TO authenticated USING (auth.uid() = user_id);