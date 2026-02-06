import React from 'react';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import TabNavigator from './TabNavigator';
import CreatePlanScreen from '../screens/CreatePlanScreen';
import EditPlanScreen from '../screens/EditPlanScreen';
import { theme } from '../constants/theme';
import { RootStackParamList } from '../models/types';

const Stack = createNativeStackNavigator<RootStackParamList>();

export default function AppNavigator() {
  return (
    <Stack.Navigator
      screenOptions={{
        headerStyle: { backgroundColor: theme.colors.white },
        headerTintColor: theme.colors.primary,
        headerTitleStyle: { fontWeight: 'bold' },
      }}
    >
      <Stack.Screen 
        name="Main" 
        component={TabNavigator} 
        options={{ headerShown: false }} 
      />
      <Stack.Screen 
        name="CreatePlan" 
        component={CreatePlanScreen} 
        options={{ headerShown: false }} 
      />
      <Stack.Screen 
        name="EditPlan" 
        component={EditPlanScreen} 
        options={{ headerShown: false }} 
      />
    </Stack.Navigator>
  );
}
