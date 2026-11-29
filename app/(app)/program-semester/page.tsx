"use client";
import { Suspense } from "react";
import { ProgramPage } from "@/components/program/program-page";
export default function Page() { return <Suspense><ProgramPage kind="semester" /></Suspense>; }
