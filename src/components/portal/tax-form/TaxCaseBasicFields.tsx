import React from 'react';

export interface TaxCaseBasicFieldsProps {
  children?: React.ReactNode;
}

export const TaxCaseBasicFields: React.FC<TaxCaseBasicFieldsProps> = ({children}) => {
  return <>{children}</>;
};