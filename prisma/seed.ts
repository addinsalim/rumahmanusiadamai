import { PrismaClient } from "@prisma/client";
import { hash } from "bcryptjs";
import { DEFAULT_ORGANIZATION_MEMBERS } from "../lib/organization";

const prisma = new PrismaClient();

async function main() {
  const roles = [
    ["DONOR", "Donatur"],
    ["CONTENT_ADMIN", "Admin Konten"],
    ["CAMPAIGN_ADMIN", "Admin Program"],
    ["FINANCE_ADMIN", "Admin Keuangan"],
    ["SUPER_ADMIN", "Super Admin"]
  ] as const;

  for (const [code, name] of roles) {
    await prisma.role.upsert({
      where: { code },
      update: { name },
      create: { code, name, description: `Role ${name}` }
    });
  }

  const pillarSeeds = [
    { name: "Wakaf Al-Qur'an", slug: "wakaf-al-quran", description: "Gerakan kebaikan untuk meningkatkan kecintaan dan pemahaman terhadap Al-Qur'an melalui penyediaan, distribusi, dan wakaf mushaf Al-Qur'an.", sortOrder: 1 },
    { name: "Wakaf Air Bersih", slug: "wakaf-air-bersih", description: "Program penyediaan sarana air bersih berkelanjutan meneladani wakaf Sumur Raumah Khalifah Utsman bin Affan bagi rumah tangga, rumah ibadah, fasilitas umum, dan seluruh makhluk hidup terutama di daerah 3T.", sortOrder: 2 },
    { name: "Pendidikan", slug: "pendidikan", description: "Membangun generasi yang cerdas, berkarakter, berakhlak mulia, dan memiliki kesempatan yang sama untuk memperoleh pendidikan.", sortOrder: 3 },
    { name: "Kesehatan", slug: "kesehatan", description: "Meningkatkan kualitas hidup masyarakat melalui akses pelayanan kesehatan yang terjangkau, merata, dan berorientasi pada pencegahan.", sortOrder: 4 },
    { name: "Sosial Kemanusiaan", slug: "sosial-kemanusiaan", description: "Membangun solidaritas dan kepedulian sosial untuk membantu sesama manusia tanpa membedakan latar belakang, suku, maupun golongan.", sortOrder: 5 }
  ];

  for (const pillar of pillarSeeds) {
    await prisma.pillar.upsert({ where: { slug: pillar.slug }, update: pillar, create: pillar });
  }

  const adminEmail = process.env.BOOTSTRAP_ADMIN_EMAIL;
  const adminPassword = process.env.BOOTSTRAP_ADMIN_PASSWORD;
  if (adminEmail && adminPassword) {
    if (adminPassword.length < 12) throw new Error("BOOTSTRAP_ADMIN_PASSWORD minimal 12 karakter.");
    const role = await prisma.role.findUniqueOrThrow({ where: { code: "SUPER_ADMIN" } });
    const passwordHash = await hash(adminPassword, 12);
    const user = await prisma.user.upsert({
      where: { email: adminEmail.toLowerCase() },
      update: {},
      create: { name: "Super Admin", email: adminEmail.toLowerCase(), passwordHash }
    });
    await prisma.userRole.upsert({
      where: { userId_roleId: { userId: user.id, roleId: role.id } },
      update: {},
      create: { userId: user.id, roleId: role.id }
    });
    console.log("Bootstrap Super Admin:", adminEmail);

    const starterCampaigns = [
      {
        pillarSlug: "wakaf-al-quran",
        title: "Wakaf 1 Juta Al-Qur'an untuk Pelosok Negeri",
        slug: "wakaf-1-juta-al-quran-pelosok-negeri",
        shortDescription: "Penyaluran mushaf Al-Qur'an layak baca bagi masjid, musholla, pesantren salafiyah dan modern, serta rumah belajar Al-Qur'an di daerah terpencil.",
        description: "Program Wakaf Al-Qur'an Yayasan Rumah Manusia Damai berikhtiar menghadirkan mushaf Al-Qur'an yang layak dan berkualitas bagi santri yatim, dhuafa, serta masyarakat di wilayah pelosok yang masih kekurangan mushaf. Setiap wakaf disalurkan secara langsung disertai pembinaan membaca Al-Qur'an.",
        targetAmount: 100000000n,
        policyTitle: "Kebijakan Penyaluran Wakaf Al-Qur'an",
        policyDescription: "Dana terhimpun dialokasikan untuk pengadaan mushaf Al-Qur'an standar resmi, ongkos distribusi ke lokasi sasaran, serta pendampingan rumah belajar Al-Qur'an."
      },
      {
        pillarSlug: "wakaf-air-bersih",
        title: "Wakaf Sarana Air Bersih untuk Daerah 3T & Pelosok",
        slug: "wakaf-air-bersih-daerah-3t",
        shortDescription: "Pembangunan sumur bor dan sarana air bersih berkelanjutan meneladani Sumur Raumah bagi rumah tangga, rumah ibadah, dan fasilitas umum di wilayah 3T.",
        description: "Meski 92,64% rumah tangga secara nasional telah mengakses air layak, masih ada 7,36% rumah tangga terutama di daerah terpencil dan 3T yang kekurangan air bersih. Meneladani wakaf Sumur Raumah Khalifah Utsman bin Affan, RMD menghadirkan sarana air bersih bagi seluruh masyarakat dan makhluk hidup.",
        targetAmount: 85000000n,
        policyTitle: "Kebijakan Penyaluran Wakaf Air Bersih",
        policyDescription: "Dana ZISWAF dialokasikan untuk pengeboran sumur air bersih, tangki penampungan, instalasi pipa ke rumah tangga, rumah ibadah, fasilitas umum, serta pemeliharaan berkelanjutan."
      },
      {
        pillarSlug: "pendidikan",
        title: "Beasiswa Pendidikan Yatim & Dhuafa Berprestasi",
        slug: "beasiswa-pendidikan-yatim-dhuafa",
        shortDescription: "Dukungan biaya sekolah, perlengkapan belajar, dan pembinaan karakter untuk anak yatim dan keluarga prasejahtera.",
        description: "Pendidikan adalah kunci memutus mata rantai keterbatasan. Program ini membantu pembiayaan pendidikan formal, penyediaan seragam dan buku sekolah, serta pendampingan literasi dan akhlak bagi anak-anak yatim dan dhuafa agar terus bersekolah hingga jenjang lebih tinggi.",
        targetAmount: 75000000n,
        policyTitle: "Kebijakan Penyaluran Dana Beasiswa Pendidikan",
        policyDescription: "Dana disalurkan untuk biaya pendidikan langsung, paket perlengkapan belajar, dan operasional rumah belajar binaan Yayasan Rumah Manusia Damai."
      },
      {
        pillarSlug: "kesehatan",
        title: "Layanan Kesehatan & Bantuan Pengobatan Dhuafa",
        slug: "layanan-kesehatan-bantuan-dhuafa",
        shortDescription: "Pemeriksaan kesehatan gratis, penyediaan obat esensial, dan bantuan biaya pengobatan bagi warga kurang mampu.",
        description: "Kesehatan yang baik adalah hak setiap insan. Melalui program Kesehatan, Yayasan Rumah Manusia Damai menyelenggarakan bakti sosial pemeriksaan kesehatan gratis, edukasi sanitasi bersih, serta santunan biaya pengobatan darurat bagi masyarakat prasejahtera.",
        targetAmount: 80000000n,
        policyTitle: "Kebijakan Penyaluran Dana Kesehatan",
        policyDescription: "Seluruh donasi program kesehatan dialokasikan untuk pengadaan obat dan alat kesehatan lapangan, layanan medis gratis, serta bantuan biaya berobat penerima manfaat."
      },
      {
        pillarSlug: "sosial-kemanusiaan",
        title: "Tanggap Bencana & Paket Sembako Keluarga Prasejahtera",
        slug: "tanggap-bencana-paket-sembako",
        shortDescription: "Distribusi paket pangan bergizi, santunan yatim dhuafa, dan aksi cepat tanggap kemanusiaan.",
        description: "Program Sosial Kemanusiaan hadir untuk merespons kebutuhan mendesak masyarakat terdampak musibah serta keluarga rentan melalui bantuan paket sembako pokok, layanan dapur umum, dan dukungan sosial berkelanjutan.",
        targetAmount: 60000000n,
        policyTitle: "Kebijakan Penyaluran Dana Sosial Kemanusiaan",
        policyDescription: "Dana digunakan untuk pengadaan bahan pangan pokok, logistik tanggap darurat bencana, dan santunan langsung kepada keluarga penerima manfaat."
      }
    ];

    for (const item of starterCampaigns) {
      const pillar = await prisma.pillar.findUnique({ where: { slug: item.pillarSlug } });
      if (!pillar) continue;
      const existing = await prisma.campaign.findUnique({ where: { slug: item.slug } });
      if (!existing) {
        await prisma.campaign.create({
          data: {
            pillarId: pillar.id,
            title: item.title,
            slug: item.slug,
            shortDescription: item.shortDescription,
            description: item.description,
            targetAmount: item.targetAmount,
            status: "PUBLISHED",
            publishedAt: new Date(),
            createdBy: user.id,
            policies: {
              create: {
                version: 1,
                policyTitle: item.policyTitle,
                policyDescription: item.policyDescription,
                isActive: true,
                effectiveAt: new Date(),
                createdBy: user.id
              }
            }
          }
        });
      }
    }
    console.log("Starter campaigns siap.");
  } else {
    console.log("Role dan pilar dibuat. Atur BOOTSTRAP_ADMIN_EMAIL/PASSWORD untuk membuat Super Admin awal.");
  }

  const orgCount = await prisma.organizationMember.count();
  if (orgCount === 0) {
    await prisma.organizationMember.createMany({
      data: DEFAULT_ORGANIZATION_MEMBERS
    });
    console.log("Struktur organisasi awal (9 pengurus) siap.");
  }
}

main().finally(async () => prisma.$disconnect());
