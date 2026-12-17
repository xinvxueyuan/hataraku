/**
 * Turns the API's credential failures into messages the sign-in form can show.
 *
 * Better Auth deliberately returns the same rejection for a wrong password and an unknown
 * account; the copy keeps that opacity while making the common failures readable in Chinese.
 */
export const readableAuthFailure = (error: {
  code?: string;
  message?: string;
  statusText?: string;
}): string => {
  if (
    error.code === "INVALID_EMAIL_OR_PASSWORD" ||
    /invalid email or password/iu.test(error.message ?? "")
  ) {
    return "邮箱或密码不正确。";
  }

  if (error.code === "USER_ALREADY_EXISTS") {
    return "这个邮箱已经注册，请直接登录。";
  }

  return error.message ?? error.statusText ?? "操作失败，请稍后再试。";
};
