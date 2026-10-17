/**
 * Pintor WebGL2 del visor 3D: un VBO por modelo, buffer de profundidad y sombreado plano en el shader
 * (normal por derivadas de pantalla, válido aunque el orden de vértices de IFClite no sea fiable).
 * El resaltado se resuelve en GPU comparando el `expressId` por vértice con un uniform.
 */

type Vec3 = [number, number, number];

const MESH_VS = `#version 300 es
in vec3 a_pos;
in uint a_id;
uniform mat4 u_viewProj;
uniform vec3 u_offset;
uniform uint u_highlight;
uniform bool u_hasHighlight;
out vec3 v_world;
flat out uint v_hl;
void main() {
  vec3 p = a_pos + u_offset;
  v_world = p;
  v_hl = (u_hasHighlight && a_id == u_highlight) ? 1u : 0u;
  gl_Position = u_viewProj * vec4(p, 1.0);
}`;

const MESH_FS = `#version 300 es
precision highp float;
in vec3 v_world;
flat in uint v_hl;
uniform vec3 u_color;
uniform vec3 u_light;
out vec4 o_color;
void main() {
  vec3 n = normalize(cross(dFdx(v_world), dFdy(v_world)));
  float shade = 0.4 + 0.6 * abs(dot(n, u_light));
  vec3 base = v_hl == 1u ? vec3(0.96, 0.62, 0.04) : u_color;
  o_color = vec4(base * shade, 1.0);
}`;

const LINE_VS = `#version 300 es
in vec3 a_pos;
uniform mat4 u_viewProj;
void main() { gl_Position = u_viewProj * vec4(a_pos, 1.0); }`;

const LINE_FS = `#version 300 es
precision mediump float;
uniform vec4 u_color;
out vec4 o_color;
void main() { o_color = u_color; }`;

interface GpuModel {
  vao: WebGLVertexArrayObject;
  buffers: WebGLBuffer[];
  indexBuffer: WebGLBuffer;
  indexCount: number;
}

export interface MeshDrawCall {
  modelId: string;
  offset: Vec3;
  color: Vec3;
  /** expressId resaltado en este modelo, o `null`. */
  highlight: number | null;
}

function compile(gl: WebGL2RenderingContext, vs: string, fs: string): WebGLProgram {
  const program = gl.createProgram()!;
  for (const [type, src] of [
    [gl.VERTEX_SHADER, vs],
    [gl.FRAGMENT_SHADER, fs],
  ] as const) {
    const shader = gl.createShader(type)!;
    gl.shaderSource(shader, src);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
      throw new Error(`WebGL shader: ${gl.getShaderInfoLog(shader)}`);
    }
    gl.attachShader(program, shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    throw new Error(`WebGL program: ${gl.getProgramInfoLog(program)}`);
  }
  return program;
}

export class WebGlMeshPainter {
  private readonly meshProgram: WebGLProgram;
  private readonly lineProgram: WebGLProgram;
  private readonly lineBuffer: WebGLBuffer;
  private readonly lineVao: WebGLVertexArrayObject;
  private readonly models = new Map<string, GpuModel>();

  constructor(private readonly gl: WebGL2RenderingContext) {
    this.meshProgram = compile(gl, MESH_VS, MESH_FS);
    this.lineProgram = compile(gl, LINE_VS, LINE_FS);
    this.lineBuffer = gl.createBuffer()!;
    this.lineVao = gl.createVertexArray()!;
    gl.bindVertexArray(this.lineVao);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.lineBuffer);
    const loc = gl.getAttribLocation(this.lineProgram, "a_pos");
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, 3, gl.FLOAT, false, 0, 0);
    gl.bindVertexArray(null);
  }

  /** Sube (o reemplaza) la malla de un modelo. `positions` en el marco local RTC del modelo. */
  setModel(modelId: string, positions: Float32Array, indices: Uint32Array, expressIds: Uint32Array): void {
    this.removeModel(modelId);
    const gl = this.gl;
    const vao = gl.createVertexArray()!;
    gl.bindVertexArray(vao);

    const posBuffer = gl.createBuffer()!;
    gl.bindBuffer(gl.ARRAY_BUFFER, posBuffer);
    gl.bufferData(gl.ARRAY_BUFFER, positions, gl.STATIC_DRAW);
    const posLoc = gl.getAttribLocation(this.meshProgram, "a_pos");
    gl.enableVertexAttribArray(posLoc);
    gl.vertexAttribPointer(posLoc, 3, gl.FLOAT, false, 0, 0);

    const idBuffer = gl.createBuffer()!;
    gl.bindBuffer(gl.ARRAY_BUFFER, idBuffer);
    gl.bufferData(gl.ARRAY_BUFFER, expressIds, gl.STATIC_DRAW);
    const idLoc = gl.getAttribLocation(this.meshProgram, "a_id");
    gl.enableVertexAttribArray(idLoc);
    gl.vertexAttribIPointer(idLoc, 1, gl.UNSIGNED_INT, 0, 0);

    const indexBuffer = gl.createBuffer()!;
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, indexBuffer);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, indices, gl.STATIC_DRAW);
    gl.bindVertexArray(null);

    this.models.set(modelId, {
      vao,
      buffers: [posBuffer, idBuffer],
      indexBuffer,
      indexCount: indices.length,
    });
  }

  /** Sustituye los índices (p. ej. al aislar elementos) sin volver a subir los vértices. */
  setModelIndices(modelId: string, indices: Uint32Array): void {
    const model = this.models.get(modelId);
    if (!model) return;
    const gl = this.gl;
    gl.bindVertexArray(model.vao);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, model.indexBuffer);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, indices, gl.STATIC_DRAW);
    gl.bindVertexArray(null);
    model.indexCount = indices.length;
  }

  removeModel(modelId: string): void {
    const model = this.models.get(modelId);
    if (!model) return;
    const gl = this.gl;
    gl.deleteVertexArray(model.vao);
    for (const b of model.buffers) gl.deleteBuffer(b);
    gl.deleteBuffer(model.indexBuffer);
    this.models.delete(modelId);
  }

  /** Limpia el lienzo y dibuja mallas y líneas (rejilla, ejes) con la matriz de vista dada (column-major). */
  draw(
    viewProj: Float32Array,
    calls: MeshDrawCall[],
    light: Vec3,
    lines: { vertices: Float32Array; color: [number, number, number, number]; viewProj?: Float32Array; viewport?: [number, number, number, number] }[],
  ): void {
    const gl = this.gl;
    gl.viewport(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight);
    gl.clearColor(0.043, 0.071, 0.125, 1);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.enable(gl.DEPTH_TEST);
    gl.depthFunc(gl.LEQUAL);

    gl.useProgram(this.meshProgram);
    const u = (name: string) => gl.getUniformLocation(this.meshProgram, name);
    gl.uniformMatrix4fv(u("u_viewProj"), false, viewProj);
    gl.uniform3f(u("u_light"), light[0], light[1], light[2]);
    for (const call of calls) {
      const model = this.models.get(call.modelId);
      if (!model || model.indexCount === 0) continue;
      gl.uniform3f(u("u_offset"), call.offset[0], call.offset[1], call.offset[2]);
      gl.uniform3f(u("u_color"), call.color[0], call.color[1], call.color[2]);
      gl.uniform1i(u("u_hasHighlight"), call.highlight === null ? 0 : 1);
      gl.uniform1ui(u("u_highlight"), call.highlight ?? 0);
      gl.bindVertexArray(model.vao);
      gl.drawElements(gl.TRIANGLES, model.indexCount, gl.UNSIGNED_INT, 0);
    }

    gl.useProgram(this.lineProgram);
    gl.bindVertexArray(this.lineVao);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.lineBuffer);
    for (const line of lines) {
      if (line.viewport) {
        gl.viewport(...line.viewport);
        gl.disable(gl.DEPTH_TEST);
      }
      gl.uniformMatrix4fv(gl.getUniformLocation(this.lineProgram, "u_viewProj"), false, line.viewProj ?? viewProj);
      gl.uniform4f(gl.getUniformLocation(this.lineProgram, "u_color"), ...line.color);
      gl.bufferData(gl.ARRAY_BUFFER, line.vertices, gl.STREAM_DRAW);
      gl.drawArrays(gl.LINES, 0, line.vertices.length / 3);
      if (line.viewport) {
        gl.viewport(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight);
        gl.enable(gl.DEPTH_TEST);
      }
    }
    gl.bindVertexArray(null);
  }
}
