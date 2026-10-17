import type { ElementProperties, ElementRef } from "../../../domain/models";
import type { PropertyReaderPort } from "../../ports/property-reader.port";

export class GetElementPropertiesUseCase {
  constructor(private readonly reader: PropertyReaderPort) {}

  async execute(ref: ElementRef): Promise<ElementProperties> {
    const props = await this.reader.getElementProperties(ref);
    // La identidad la fija la petición: un adaptador no puede devolver otro modelo.
    return { ...props, ref: { ...props.ref, modelId: ref.modelId, expressId: ref.expressId } };
  }
}
