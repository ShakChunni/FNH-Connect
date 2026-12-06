import React from "react";

export default function LoginLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="clinic-auth-frame relative flex min-h-dvh items-center justify-center overflow-hidden lg:p-6">
      <div className="w-full max-w-[1400px] relative z-10 flex items-center justify-center">
        {children}
      </div>
    </div>
  );
}
