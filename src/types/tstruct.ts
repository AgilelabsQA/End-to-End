export type TstructFieldType =
  | 'text'
  | 'number'
  | 'date'
  | 'checkbox'
  | 'radio'
  | 'select'
  | 'timestamp'
  | 'dynamicSelect'
  | 'multiSelect'
  | 'checklist'
  | 'richText'
  | 'guid';

export interface TstructFieldValue {
  label: string;
  fieldName?: string;
  type: TstructFieldType;
  value: string | number | boolean | string[];
  option?: string;
}

export interface AxputAllFieldsTestData {
  mainFields: TstructFieldValue[];
  gridRows: Array<Record<string, TstructFieldValue>>;
  tableFieldFields: TstructFieldValue[];
}
