import HomePage from './pages/HomePage';
import ProfileSetupPage from './pages/ProfileSetupPage';
import WaterPlanPage from './pages/WaterPlanPage';
import HistoryPage from './pages/HistoryPage';
import LoginPage from './pages/LoginPage';
import type { ReactNode } from 'react';

interface RouteConfig {
  name: string;
  path: string;
  element: ReactNode;
  visible?: boolean;
}

const routes: RouteConfig[] = [
  {
    name: '首页',
    path: '/',
    element: <HomePage />,
  },
  {
    name: '基础数据设置',
    path: '/profile-setup',
    element: <ProfileSetupPage />,
  },
  {
    name: '喝水计划',
    path: '/water-plan',
    element: <WaterPlanPage />,
  },
  {
    name: '历史记录',
    path: '/history',
    element: <HistoryPage />,
  },
  {
    name: '登录',
    path: '/login',
    element: <LoginPage />,
    visible: false,
  },
];

export default routes;
