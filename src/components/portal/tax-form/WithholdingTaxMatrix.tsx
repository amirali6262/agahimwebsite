import React from 'react';

export interface WithholdingTaxMatrixProps {
  children?: React.ReactNode;
}

export const WithholdingTaxMatrix: React.FC<WithholdingTaxMatrixProps> = ({children}) => {
  return <>{children}</>;
};