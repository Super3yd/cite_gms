import { Head } from "@inertiajs/react";
import DashboardLayout from "../layouts/dashboard-layout";

export default function Placeholder({ title }: { title: string }) {
    return (
        <DashboardLayout>
            <Head title={title} />
            <div className="bg-white rounded-xl border border-slate-200 p-10 text-center">
                <h1 className="text-lg font-semibold text-slate-800 mb-1">{title}</h1>
                <p className="text-sm text-slate-500">This section is being built next.</p>
            </div>
        </DashboardLayout>
    );
}