import peerDepsExternal from "rollup-plugin-peer-deps-external";
import typescript from "@rollup/plugin-typescript";
import resolve from "@rollup/plugin-node-resolve";
import commonjs from "@rollup/plugin-commonjs";
import postcss from "rollup-plugin-postcss";
import terser from "@rollup/plugin-terser";
import dts from "rollup-plugin-dts";
import postcssImport from "postcss-import";
import { visualizer } from "rollup-plugin-visualizer";
import replace from "@rollup/plugin-replace";
import fs from "fs";

const packageJson = require("./package.json");
const isProduction = process.env.NODE_ENV === "production";

export default [
	{
		input: "src/index.ts",
		output: [
			{
				dir: "dist",
				entryFileNames: "index.js",
				chunkFileNames: "chunks/[name]-[hash].js",
				format: "cjs",
				sourcemap: !isProduction,
				exports: "named",
			},
			{
				dir: "dist",
				entryFileNames: "index.mjs",
				chunkFileNames: "chunks/[name]-[hash].mjs",
				format: "esm",
				sourcemap: !isProduction,
				exports: "named",
			},
		],
		plugins: [
			peerDepsExternal(),
			replace({
				preventAssignment: true,
				values: {
					"process.env.NODE_ENV": JSON.stringify(isProduction ? "production" : "development"),
				},
			}),
			resolve(),
			commonjs(),
			typescript({ tsconfig: "./tsconfig.json" }),
			terser({
				format: {
					comments: false,
				},
				compress: {
					drop_debugger: isProduction,
					// Warnings and errors stay: without them a wrong setup fails silently.
					pure_funcs: isProduction ? ["console.log", "console.info", "console.debug"] : [],
				},
				mangle: {
					toplevel: true,
				},
			}),
			postcss({
				plugins: [postcssImport()],
				inject: true,
				minimize: true,
			}),
			visualizer({
				open: false,
				gzipSize: true,
				brotliSize: true,
				filename: "bundle-analysis.html",
			}),
			{
				// Lets Next.js server components import the widgets. Rollup drops the
				// directive from source files, so it is added to the finished entries.
				name: "use-client",
				generateBundle(_options, bundle) {
					for (const file of Object.values(bundle)) {
						if (file.type === "chunk") file.code = `"use client";\n${file.code}`;
					}
				},
			},
		],
		external: ["react", "react-dom"],
	},
	// The <script> version: one file with React and the styles inside. Served by the
	// RoastNest server, so only built inside its repository.
	fs.existsSync("../dashboard/public") && {
		input: "src/embed.tsx",
		output: { file: "../dashboard/public/widget.js", format: "iife", inlineDynamicImports: true },
		plugins: [
			replace({
				preventAssignment: true,
				values: { "process.env.NODE_ENV": JSON.stringify("production") },
			}),
			resolve({ browser: true }),
			commonjs(),
			typescript({ tsconfig: "./tsconfig.json", outDir: "../dashboard/public", declaration: false, declarationMap: false }),
			terser({ format: { comments: false }, compress: { pure_funcs: ["console.log", "console.info", "console.debug"] } }),
			postcss({ plugins: [postcssImport()], inject: true, minimize: true }),
		],
	},
	{
		input: "src/index.ts",
		output: [{ file: packageJson.types }],
		plugins: [dts.default()],
		external: [/\.css$/],
	},
].filter(Boolean);
