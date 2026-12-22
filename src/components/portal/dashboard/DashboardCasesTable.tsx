import React from 'react';

export interface DashboardCasesTableProps {
  children?: React.ReactNode;
}

export const DashboardCasesTable: React.FC<DashboardCasesTableProps> = ({children}) => {
  return <>{children}</>;
};