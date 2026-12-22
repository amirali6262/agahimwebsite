import React from 'react';

export interface WorkflowEventSelectorProps {
  children?: React.ReactNode;
}

export const WorkflowEventSelector: React.FC<WorkflowEventSelectorProps> = ({children}) => {
  return <>{children}</>;
};