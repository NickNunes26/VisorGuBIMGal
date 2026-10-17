import type { ElementRef, ModelId } from "./ids";

export type SpatialNodeType =
  | "IfcProject"
  | "IfcSite"
  | "IfcBuilding"
  | "IfcBuildingStorey"
  | "IfcSpace"
  | "element";

export interface SpatialNode {
  ref: ElementRef;
  ifcClass: string;
  name?: string;
  type: SpatialNodeType;
  children: SpatialNode[];
}

export interface PropertyValue {
  name: string;
  value: string | number | boolean | null;
  unit?: string;
}

export interface PropertySet {
  name: string;
  properties: PropertyValue[];
}

export interface ElementProperties {
  ref: ElementRef;
  ifcClass: string;
  name?: string;
  attributes: Record<string, string | number | boolean | null>;
  propertySets: PropertySet[];
  materials: string[];
}

export interface ElementFilter {
  modelIds?: ModelId[];
  ifcClasses: string[];
}
