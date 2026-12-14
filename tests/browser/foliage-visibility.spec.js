import { test, expect } from '@playwright/test';

test('leaf cards stay visible from above and below with back-face culling enabled', async ({ page }) => {
    await page.goto('/');
    const views = await page.evaluate(async () => {
        const [{ ObjParser }, { Mesh }, { ShaderProgram }] = await Promise.all([
            import('/src/core/ObjParser.js'),
            import('/src/renderer/Mesh.js'),
            import('/src/renderer/ShaderProgram.js'),
        ]);
        const canvas = document.createElement('canvas');
        canvas.width = canvas.height = 64;
        const gl = canvas.getContext('webgl2', { antialias: false });
        const mesh = new Mesh(gl, ObjParser.parse(`
            v -1 0 -1
            v -1 0 1
            v 1 0 1
            v 1 0 -1
            vn 0 1 0
            usemtl PalmTree_Leaves
            f 1//1 2//1 3//1 4//1
        `));
        const program = new ShaderProgram(gl, `#version 300 es
            layout(location=0) in vec3 aPosition;
            uniform float uAngle;
            void main() {
                gl_Position = vec4(aPosition.x * 0.7, aPosition.z * sin(uAngle) * 0.7,
                    aPosition.z * cos(uAngle) * 0.7, 1.0);
            }`, `#version 300 es
            precision highp float;
            out vec4 color;
            void main() { color = vec4(0.0, 1.0, 0.0, 1.0); }
        `);
        gl.viewport(0, 0, 64, 64);
        gl.clearColor(0, 0, 0, 1);
        gl.cullFace(gl.BACK);
        program.use();
        const pixels = new Uint8Array(64 * 64 * 4);
        const coverage = (culling) => {
            if (culling) gl.enable(gl.CULL_FACE);
            else gl.disable(gl.CULL_FACE);
            gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
            mesh.draw();
            gl.readPixels(0, 0, 64, 64, gl.RGBA, gl.UNSIGNED_BYTE, pixels);
            let count = 0;
            for (let i = 1; i < pixels.length; i += 4) if (pixels[i] > 0) count++;
            return count;
        };
        const results = [-150, -90, -30, 30, 90, 150].map(angle => {
            program.setUniform1f('uAngle', angle * Math.PI / 180);
            return { angle, twoSided: coverage(false), culled: coverage(true) };
        });
        mesh.delete();
        program.delete();
        return results;
    });
    for (const view of views) {
        expect(view.culled, `visible leaf pixels at ${view.angle} degrees`).toBeGreaterThan(500);
        expect(view.culled).toBe(view.twoSided);
    }
});
