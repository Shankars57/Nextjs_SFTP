export type SftpEntry = {
  name: string;
  type: "d" | "-" | "l";
  size: number;
  modifyTime: number;
  rights: {
    user: string;
    group: string;
    other: string;
  };
};
