import React from 'react';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import HomeScreen from '../screens/HomeScreen';
import PlansScreen  from '../screens/PlansScreen';
import CalendarScreen from '../screens/CalendarScreen';
import { theme } from '../constants/theme';
import { TabParamList } from '../models/types';
import AnimatedTabBar from '../components/AnimatedTabBar';

const Tab = createBottomTabNavigator<TabParamList>();

export default function TabNavigator() {
  return (
    <Tab.Navigator
      tabBar={(props) => <AnimatedTabBar {...props} />}
      screenOptions={({ route }) => ({
        headerShown: false,
        tabBarActiveTintColor: theme.colors.primary,
        tabBarInactiveTintColor: theme.colors.textLight,
      })}
    >
      <Tab.Screen 
        name="Today" 
        component={HomeScreen as any} 
        options={{ title: '今日' }}
      />
      <Tab.Screen 
        name="Plans" 
        component={PlansScreen as any} 
        options={{ title: '计划' }}
      />
      <Tab.Screen 
        name="Calendar" 
        component={CalendarScreen as any} 
        options={{ title: '日历' }}
      />
    </Tab.Navigator>
  );
}
