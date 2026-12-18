REVOKE EXECUTE ON FUNCTION public.get_board_member_directory() FROM authenticated;
GRANT EXECUTE ON FUNCTION public.get_board_member_directory() TO service_role;