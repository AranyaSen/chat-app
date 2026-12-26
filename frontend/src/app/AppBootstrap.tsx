import { useEffect, type ReactNode } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { AppLoader } from "@/components/feedback/AppLoader";
import { userApi } from "@/features/user/api/user.api";
import { useAuthStore } from "@/stores/authStore";
import { socket } from "@/lib/socket";

export const AppBootstrap = ({ children }: { children: ReactNode }) => {
  const queryClient = useQueryClient();
  const { data: userDetails, isPending } = useQuery({
    queryKey: ["user-details"],
    queryFn: userApi.details,
    retry: false,
  });

  const setSession = useAuthStore((state) => state.setSession);
  const details = userDetails?.data;

  useEffect(() => {
    const refreshConversations = () => {
      void queryClient.invalidateQueries({ queryKey: ["conversations"] });
    };

    socket.on("message:new", refreshConversations);
    socket.on("message:deleted", refreshConversations);
    socket.on("conversation:added", refreshConversations);
    return () => {
      socket.off("message:new", refreshConversations);
      socket.off("message:deleted", refreshConversations);
      socket.off("conversation:added", refreshConversations);
    };
  }, [queryClient]);

  useEffect(() => {
    if (!details) return;

    setSession({
      username: details.username,
      id: details.id,
      name: details.name,
      email: details.email,
      is_active: details.is_active,
      is_verified: details.is_verified,
      image: details.image,
    });

    socket.connect();
    return () => { socket.disconnect(); };
  }, [details, setSession]);

  if (isPending) {
    return <AppLoader />;
  }

  return children;
};
