export const generateName = (userId: string): string => {
  const name = `User_${userId.substring(0, 5)}`;

  return name;
}