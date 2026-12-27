export const expertRoles = ["EXPERT", "EXPERT_APPLICANT"];

export function hasExpertAccess(user) {
  return expertRoles.some((role) => user?.roles?.includes(role));
}

export function expertOnly(user) {
  return (
    hasExpertAccess(user) &&
    !user.roles.some((role) =>
      [
        "PARENT",
        "ADMIN",
        "SUPER_ADMIN",
        "CONTENT_EDITOR",
        "NOTIFICATION_MANAGER",
      ].includes(role),
    )
  );
}
