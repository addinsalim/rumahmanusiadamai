import type { OrgGroup } from "@prisma/client";

export const ORG_GROUP_META: {
  key: OrgGroup;
  label: string;
  description: string;
}[] = [
  {
    key: "PENDIRI",
    label: "Pendiri Yayasan",
    description: "Para pendiri dan penggagas Yayasan Rumah Manusia Damai"
  },
  {
    key: "PEMBINA",
    label: "Dewan Pembina",
    description: "Dewan Pembina Yayasan Rumah Manusia Damai"
  },
  {
    key: "PENGAWAS",
    label: "Dewan Pengawas",
    description: "Dewan Pengawas Yayasan Rumah Manusia Damai"
  },
  {
    key: "PENGURUS_HARIAN",
    label: "Pengurus Harian",
    description: "Pengurus Harian Operasional Yayasan"
  }
];

export const ORG_GROUP_LABEL: Record<OrgGroup, string> = {
  PENDIRI: "Pendiri Yayasan",
  PEMBINA: "Dewan Pembina",
  PENGAWAS: "Dewan Pengawas",
  PENGURUS_HARIAN: "Pengurus Harian"
};

export const DEFAULT_ORGANIZATION_MEMBERS: {
  groupType: OrgGroup;
  roleTitle: string;
  fullName: string;
  subtitle: string;
  photoUrl: string;
  isHighlighted: boolean;
  sortOrder: number;
}[] = [
  {
    groupType: "PEMBINA",
    roleTitle: "Ketua Pembina",
    fullName: "Dr. KH. Rusli Effendi, S.Pd.I., S.E., M.Si.",
    subtitle: "Ketua Dewan Pembina Yayasan",
    photoUrl: "/pengurus/rusli-effendi.jpg",
    isHighlighted: true,
    sortOrder: 1
  },
  {
    groupType: "PEMBINA",
    roleTitle: "Anggota Pembina",
    fullName: "Prof. Dr. Ir. Muhammad Nadratuzzaman Hosen, M.S., M.Sc., Ph.D.",
    subtitle: "Anggota Dewan Pembina",
    photoUrl: "/pengurus/nadratuzzaman-hosen.jpg",
    isHighlighted: false,
    sortOrder: 2
  },
  {
    groupType: "PEMBINA",
    roleTitle: "Anggota Pembina",
    fullName: "Prof. Dr. H. Waryono Abdul Ghofur, M.Ag.",
    subtitle: "Anggota Dewan Pembina",
    photoUrl: "/pengurus/waryono-abdul-ghofur.jpg",
    isHighlighted: false,
    sortOrder: 3
  },
  {
    groupType: "PENGAWAS",
    roleTitle: "Ketua Pengawas",
    fullName: "Irjen Pol (Purn) Dra. Desy Andriani",
    subtitle: "Ketua Dewan Pengawas Yayasan",
    photoUrl: "/pengurus/desy-andriani.jpg",
    isHighlighted: true,
    sortOrder: 4
  },
  {
    groupType: "PENGAWAS",
    roleTitle: "Anggota Pengawas",
    fullName: "Brigjen TNI Heri Abriyadi, S.E., M.Han.",
    subtitle: "Anggota Dewan Pengawas",
    photoUrl: "/pengurus/heri-abriyadi.jpg",
    isHighlighted: false,
    sortOrder: 5
  },
  {
    groupType: "PENGAWAS",
    roleTitle: "Anggota Pengawas",
    fullName: "Betha A. Djardjis",
    subtitle: "Anggota Dewan Pengawas",
    photoUrl: "/pengurus/betha-djardjis.jpg",
    isHighlighted: false,
    sortOrder: 6
  },
  {
    groupType: "PENGURUS_HARIAN",
    roleTitle: "Ketua",
    fullName: "Irsal, S.H.",
    subtitle: "Ketua Yayasan",
    photoUrl: "/pengurus/irsal.jpg",
    isHighlighted: true,
    sortOrder: 7
  },
  {
    groupType: "PENGURUS_HARIAN",
    roleTitle: "Sekretaris",
    fullName: "Poppy Jane Intania, M.Kes., M.M.",
    subtitle: "Sekretaris Yayasan",
    photoUrl: "/pengurus/poppy-jane-intania.jpg",
    isHighlighted: true,
    sortOrder: 8
  },
  {
    groupType: "PENGURUS_HARIAN",
    roleTitle: "Bendahara",
    fullName: "Dinul Hasan",
    subtitle: "Bendahara Yayasan",
    photoUrl: "/pengurus/dinul-hasan.jpg",
    isHighlighted: false,
    sortOrder: 9
  }
];

export function isValidOrgPhotoUrl(val: string | null | undefined): boolean {
  if (!val) return true;
  const s = val.trim();
  if (!s) return true;
  if (s.startsWith("/")) return true;
  if (s.startsWith("https://") || s.startsWith("http://")) return true;
  if (/^data:image\/(jpeg|jpg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(s)) {
    return s.length <= 2_000_000;
  }
  return false;
}
