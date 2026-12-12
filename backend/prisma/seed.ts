import 'dotenv/config';
import {
  ApplicationStatus,
  DisputeStatus,
  EarningsEntryStatus,
  NotificationType,
  Prisma,
  PrismaClient,
  Role,
  UserStatus,
  VacancyStatus,
  VerificationStatus,
} from '@prisma/client';
import * as bcrypt from 'bcryptjs';

const prisma = new PrismaClient();
const BCRYPT_ROUNDS = 12;

interface ScheduleSlot {
  dayOfWeek: number;
  startMinute: number;
  endMinute: number;
}

const slot = (dayOfWeek: number, start: string, end: string): ScheduleSlot => ({
  dayOfWeek,
  startMinute: Number(start.slice(0, 2)) * 60 + Number(start.slice(3, 5)),
  endMinute: Number(end.slice(0, 2)) * 60 + Number(end.slice(3, 5)),
});

const hoursFromNow = (hours: number): Date => new Date(Date.now() + hours * 60 * 60 * 1000);

async function upsertCandidate(
  email: string,
  passwordHash: string,
  profile: {
    fullName: string;
    city: string;
    phone?: string;
    about?: string;
    minHourlyRateKopecks?: number;
  },
  availability: ScheduleSlot[],
) {
  const user = await prisma.user.upsert({
    where: { email },
    update: { passwordHash, role: Role.CANDIDATE, status: UserStatus.ACTIVE },
    create: { email, passwordHash, role: Role.CANDIDATE },
  });

  const candidate = await prisma.candidateProfile.upsert({
    where: { userId: user.id },
    update: { ...profile },
    create: { userId: user.id, ...profile },
  });

  await prisma.availabilityInterval.deleteMany({ where: { candidateId: candidate.id } });
  await prisma.availabilityInterval.createMany({
    data: availability.map((item) => ({ candidateId: candidate.id, ...item })),
  });

  return candidate;
}

async function upsertEmployer(
  email: string,
  passwordHash: string,
  company: {
    name: string;
    city: string;
    address: string;
    description?: string;
  },
  verification?: {
    verificationStatus?: VerificationStatus;
    verifiedAt?: Date | null;
  },
) {
  const user = await prisma.user.upsert({
    where: { email },
    update: { passwordHash, role: Role.EMPLOYER, status: UserStatus.ACTIVE },
    create: { email, passwordHash, role: Role.EMPLOYER },
  });

  const existing = await prisma.company.findUnique({ where: { ownerId: user.id } });
  return existing
    ? prisma.company.update({
        where: { id: existing.id },
        data: { ...company, ...verification },
      })
    : prisma.company.create({ data: { ownerId: user.id, ...company, ...verification } });
}

async function upsertVacancy(
  companyId: string,
  input: {
    title: string;
    description: string;
    city: string;
    address: string;
    hourlyRateKopecks: number;
    responseDeadlineHours: number;
    status?: VacancyStatus;
    schedule: ScheduleSlot[];
  },
) {
  const existing = await prisma.vacancy.findFirst({
    where: { companyId, title: input.title },
  });

  const status = input.status ?? VacancyStatus.PUBLISHED;
  const data = {
    title: input.title,
    description: input.description,
    city: input.city,
    address: input.address,
    hourlyRateKopecks: input.hourlyRateKopecks,
    responseDeadlineHours: input.responseDeadlineHours,
    status,
    ...(status === VacancyStatus.PUBLISHED ? { publishedAt: new Date() } : {}),
  };

  if (existing) {
    return prisma.vacancy.update({
      where: { id: existing.id },
      data: {
        ...data,
        schedule: {
          deleteMany: {},
          create: input.schedule,
        },
      },
      include: { schedule: true },
    });
  }

  return prisma.vacancy.create({
    data: {
      companyId,
      ...data,
      schedule: { create: input.schedule },
    },
    include: { schedule: true },
  });
}

async function ensureStatusHistory(
  applicationId: string,
  status: ApplicationStatus,
  candidateUserId: string,
  employerUserId: string,
  createdAt: Date,
): Promise<void> {
  const existing = await prisma.applicationStatusEvent.count({ where: { applicationId } });
  if (existing > 0) {
    return;
  }

  const events: Prisma.ApplicationStatusEventCreateManyInput[] = [
    {
      applicationId,
      status: ApplicationStatus.PENDING,
      actorId: candidateUserId,
      actorRole: Role.CANDIDATE,
      createdAt,
    },
  ];

  if (status === ApplicationStatus.COMPLETED)
    events.push({
      applicationId,
      status: ApplicationStatus.INVITED,
      previousStatus: ApplicationStatus.PENDING,
      actorId: employerUserId,
      actorRole: Role.EMPLOYER,
      createdAt: new Date(createdAt.getTime() + 30 * 60 * 1000),
    });
  if (status !== ApplicationStatus.PENDING) {
    events.push({
      applicationId,
      status,
      previousStatus:
        status === ApplicationStatus.COMPLETED
          ? ApplicationStatus.INVITED
          : ApplicationStatus.PENDING,
      actorId: employerUserId,
      actorRole: Role.EMPLOYER,
      createdAt: new Date(createdAt.getTime() + 60 * 60 * 1000),
    });
  }

  await prisma.applicationStatusEvent.createMany({ data: events });
}

async function upsertApplication(
  vacancy: {
    id: string;
    hourlyRateKopecks: number;
    city: string;
    address: string;
    responseDeadlineHours: number;
    schedule: { dayOfWeek: number; startMinute: number; endMinute: number }[];
  },
  candidateId: string,
  candidateUserId: string,
  employerUserId: string,
  status: ApplicationStatus,
) {
  const takenAt = new Date();
  const deadlineAt = hoursFromNow(vacancy.responseDeadlineHours);

  const application = await prisma.application.upsert({
    where: { vacancyId_candidateId: { vacancyId: vacancy.id, candidateId } },
    update: {},
    create: {
      vacancyId: vacancy.id,
      candidateId,
      status,
      snapshotRateKopecks: vacancy.hourlyRateKopecks,
      snapshotCity: vacancy.city,
      snapshotAddress: vacancy.address,
      snapshotSchedule: vacancy.schedule.map((item) => ({
        dayOfWeek: item.dayOfWeek,
        start: `${String(Math.floor(item.startMinute / 60)).padStart(2, '0')}:${String(item.startMinute % 60).padStart(2, '0')}`,
        end: `${String(Math.floor(item.endMinute / 60)).padStart(2, '0')}:${String(item.endMinute % 60).padStart(2, '0')}`,
      })) as unknown as Prisma.InputJsonValue,
      snapshotDeadlineHours: vacancy.responseDeadlineHours,
      snapshotTakenAt: takenAt,
      deadlineAt,
      ...(status !== ApplicationStatus.PENDING ? { decidedAt: new Date() } : {}),
      ...(status === ApplicationStatus.COMPLETED ? { completedAt: new Date() } : {}),
    },
  });

  await ensureStatusHistory(
    application.id,
    status,
    candidateUserId,
    employerUserId,
    application.createdAt,
  );

  return application;
}

async function ensureConversation(
  applicationId: string,
  candidateId: string,
  companyId: string,
  candidateUserId: string,
  employerUserId: string,
): Promise<void> {
  const conversation = await prisma.conversation.upsert({
    where: { applicationId },
    update: {},
    create: { applicationId, candidateId, companyId },
  });

  const messages = await prisma.message.count({ where: { conversationId: conversation.id } });
  if (messages > 0) {
    return;
  }

  await prisma.message.createMany({
    data: [
      {
        conversationId: conversation.id,
        senderId: candidateUserId,
        body: 'Здравствуйте! Подтверждаю выход в субботу.',
      },
      {
        conversationId: conversation.id,
        senderId: employerUserId,
        body: 'Отлично, ждём вас к 10:00. Возьмите документы.',
      },
    ],
  });

  await prisma.conversation.update({
    where: { id: conversation.id },
    data: { lastMessageAt: new Date() },
  });
}

async function main(): Promise<void> {
  const [adminHash, candidateHash, employerHash] = await Promise.all([
    bcrypt.hash('Admin12345', BCRYPT_ROUNDS),
    bcrypt.hash('Candidate123', BCRYPT_ROUNDS),
    bcrypt.hash('Employer123', BCRYPT_ROUNDS),
  ]);

  await prisma.user.upsert({
    where: { email: 'admin@jobsmatch.ru' },
    update: { passwordHash: adminHash, role: Role.ADMIN, status: UserStatus.ACTIVE },
    create: { email: 'admin@jobsmatch.ru', passwordHash: adminHash, role: Role.ADMIN },
  });

  const anna = await upsertCandidate(
    'anna@jobsmatch.ru',
    candidateHash,
    {
      fullName: 'Анна Смирнова',
      city: 'Москва',
      phone: '+7 999 123-45-67',
      about: 'Студентка, ищу подработку по вечерам и выходным',
      minHourlyRateKopecks: 35_000,
    },
    [
      slot(2, '18:00', '22:00'),
      slot(3, '12:00', '17:00'),
      slot(4, '18:00', '22:00'),
      slot(6, '10:00', '18:00'),
    ],
  );

  const oleg = await upsertCandidate(
    'oleg@jobsmatch.ru',
    candidateHash,
    {
      fullName: 'Олег Петров',
      city: 'Москва',
      minHourlyRateKopecks: 30_000,
    },
    [slot(2, '18:00', '22:00'), slot(4, '18:00', '22:00'), slot(6, '10:00', '14:00')],
  );

  const maria = await upsertCandidate(
    'maria@jobsmatch.ru',
    candidateHash,
    {
      fullName: 'Мария Кузнецова',
      city: 'Москва',
      about: 'Продавец с опытом работы в рознице',
      minHourlyRateKopecks: 32_000,
    },
    [slot(3, '12:00', '17:00')],
  );

  const company = await upsertEmployer(
    'hr@ritm.ru',
    employerHash,
    {
      name: 'Кофейня «Ритм»',
      city: 'Москва',
      address: 'ул. Тверская, 12',
      description: 'Кофейня в центре города',
    },
    { verificationStatus: VerificationStatus.PENDING, verifiedAt: null },
  );

  const bakery = await upsertEmployer('hr@utro.ru', employerHash, {
    name: 'Пекарня «Утро»',
    city: 'Москва',
    address: 'ул. Покровка, 8',
    description: 'Свежая выпечка и кофе с 7 утра',
  });

  const barista = await upsertVacancy(company.id, {
    title: 'Бариста',
    description: 'Обслуживание гостей, приготовление напитков. Обучение за счёт компании.',
    city: 'Москва',
    address: 'ул. Тверская, 12',
    hourlyRateKopecks: 40_000,
    responseDeadlineHours: 48,
    schedule: [slot(2, '18:00', '22:00'), slot(4, '18:00', '22:00')],
  });

  const seller = await upsertVacancy(company.id, {
    title: 'Продавец-консультант',
    description: 'Работа в торговом зале, консультации покупателей.',
    city: 'Москва',
    address: 'ул. Арбат, 5',
    hourlyRateKopecks: 35_000,
    responseDeadlineHours: 72,
    schedule: [slot(3, '12:00', '17:00')],
  });

  const courier = await upsertVacancy(company.id, {
    title: 'Курьер',
    description: 'Доставка заказов по центру города.',
    city: 'Москва',
    address: 'ул. Тверская, 12',
    hourlyRateKopecks: 30_000,
    responseDeadlineHours: 24,
    schedule: [slot(6, '10:00', '14:00')],
  });

  await upsertVacancy(company.id, {
    title: 'Помощник на выходные',
    description: 'Черновик вакансии для демонстрации кабинета работодателя.',
    city: 'Москва',
    address: 'ул. Тверская, 12',
    hourlyRateKopecks: 45_000,
    responseDeadlineHours: 48,
    status: VacancyStatus.DRAFT,
    schedule: [slot(6, '10:00', '18:00')],
  });

  const annaPending = await upsertApplication(
    barista,
    anna.id,
    anna.userId,
    company.ownerId,
    ApplicationStatus.PENDING,
  );
  const olegApplication = await upsertApplication(
    courier,
    oleg.id,
    oleg.userId,
    company.ownerId,
    ApplicationStatus.INVITED,
  );
  const mariaApplication = await upsertApplication(
    seller,
    maria.id,
    maria.userId,
    company.ownerId,
    ApplicationStatus.COMPLETED,
  );

  // В одном аккаунте Анны показываем все сценарии: ожидание, приглашение и завершение.
  const annaInvited = await upsertApplication(
    courier,
    anna.id,
    anna.userId,
    company.ownerId,
    ApplicationStatus.INVITED,
  );
  const annaCompleted = await upsertApplication(
    seller,
    anna.id,
    anna.userId,
    company.ownerId,
    ApplicationStatus.COMPLETED,
  );
  const reviewVacancy = await upsertVacancy(company.id, {
    title: 'Упаковщик заказов',
    description: 'Сборка и упаковка заказов в кофейне после обеда.',
    city: 'Москва',
    address: 'ул. Тверская, 12',
    hourlyRateKopecks: 38_000,
    responseDeadlineHours: 48,
    schedule: [slot(3, '12:00', '15:00')],
  });
  await upsertApplication(
    reviewVacancy,
    anna.id,
    anna.userId,
    company.ownerId,
    ApplicationStatus.COMPLETED,
  );
  const freeVacancy = await upsertVacancy(company.id, {
    title: 'Помощник бариста',
    description: 'Помощь бариста и подготовка зала в вечернюю смену. Подойдёт без опыта.',
    city: 'Москва',
    address: 'ул. Тверская, 12',
    hourlyRateKopecks: 45_000,
    responseDeadlineHours: 48,
    schedule: [slot(2, '18:00', '22:00'), slot(4, '18:00', '22:00')],
  });
  for (const [authorId, authorRole, targetUserId, target, comment] of [
    [
      anna.userId,
      Role.CANDIDATE,
      company.ownerId,
      { companyId: company.id },
      'График совпал, условия были понятными. Оплату получили вовремя.',
    ],
    [
      company.ownerId,
      Role.EMPLOYER,
      anna.userId,
      { candidateId: anna.id },
      'Анна пришла вовремя и быстро освоила задачи.',
    ],
  ] as const) {
    await prisma.review.upsert({
      where: { applicationId_authorId: { applicationId: annaCompleted.id, authorId } },
      update: {},
      create: {
        applicationId: annaCompleted.id,
        authorId,
        authorRole,
        targetUserId,
        ...target,
        rating: 5,
        comment,
      },
    });
  }
  await ensureConversation(annaInvited.id, anna.id, company.id, anna.userId, company.ownerId);
  const annaConversation = await prisma.conversation.findUniqueOrThrow({
    where: { applicationId: annaInvited.id },
  });
  let annaDispute = await prisma.dispute.findFirst({
    where: {
      applicationId: annaInvited.id,
      status: { in: [DisputeStatus.OPEN, DisputeStatus.IN_REVIEW] },
    },
  });
  if (!annaDispute)
    annaDispute = await prisma.dispute.create({
      data: {
        applicationId: annaInvited.id,
        initiatorId: anna.userId,
        initiatorRole: Role.CANDIDATE,
        reason: 'Уточнение оплаты смены',
        description:
          'Просим проверить, какая сумма должна быть выплачена за смену по сохранённой ставке.',
        status: DisputeStatus.OPEN,
      },
    });
  if (!(await prisma.disputeMessage.count({ where: { disputeId: annaDispute.id } }))) {
    await prisma.disputeMessage.createMany({
      data: [
        {
          disputeId: annaDispute.id,
          authorId: anna.userId,
          authorRole: Role.CANDIDATE,
          body: 'В сохранённых условиях указано 300 ₽ в час. Уточните, пожалуйста, расчёт за четыре часа.',
        },
        {
          disputeId: annaDispute.id,
          authorId: company.ownerId,
          authorRole: Role.EMPLOYER,
          body: 'Проверяем расчёт. Все условия смены сохранены в отклике.',
        },
      ],
    });
  }
  let companyRequest = await prisma.companyVerification.findFirst({
    where: { companyId: company.id, status: VerificationStatus.PENDING },
  });
  if (!companyRequest)
    companyRequest = await prisma.companyVerification.create({
      data: {
        companyId: company.id,
        status: VerificationStatus.PENDING,
        inn: '7701234567',
        ogrn: '1157746123456',
        contactName: 'Ирина Волкова',
        contactPhone: '+7 999 765-43-21',
        comment: 'Просим проверить реквизиты кофейни «Ритм».',
      },
    });
  const adminUser = await prisma.user.findUniqueOrThrow({ where: { email: 'admin@jobsmatch.ru' } });
  const notifications = [
    {
      userId: anna.userId,
      type: NotificationType.MESSAGE,
      title: 'Ответ работодателя',
      body: '«Ритм» подтвердил время выхода. Откройте переписку.',
      data: { conversationId: annaConversation.id, applicationId: annaInvited.id },
    },
    {
      userId: anna.userId,
      type: NotificationType.REVIEW,
      title: 'Работодатель оставил отзыв',
      body: 'Кофейня «Ритм» оценила работу Анны.',
      data: { applicationId: annaCompleted.id },
    },
    {
      userId: company.ownerId,
      type: NotificationType.MESSAGE,
      title: 'Сообщение от Анны',
      body: 'Соискатель подтвердил выход на смену.',
      data: { conversationId: annaConversation.id, applicationId: annaInvited.id },
    },
    {
      userId: company.ownerId,
      type: NotificationType.APPLICATION_STATUS,
      title: 'Новый отклик Анны',
      body: 'Отклик на вакансию «Бариста» ожидает решения.',
      data: { applicationId: annaPending.id, vacancyId: barista.id },
    },
    {
      userId: company.ownerId,
      type: NotificationType.VERIFICATION,
      title: 'Заявка на проверке',
      body: 'Реквизиты «Ритма» переданы администратору.',
      data: { verificationId: companyRequest.id, companyId: company.id },
    },
    {
      userId: adminUser.id,
      type: NotificationType.VERIFICATION,
      title: 'Проверить кофейню «Ритм»',
      body: 'Работодатель отправил реквизиты на верификацию.',
      data: { verificationId: companyRequest.id, companyId: company.id },
    },
    {
      userId: adminUser.id,
      type: NotificationType.DISPUTE,
      title: 'Спор по смене Анны',
      body: 'Участники просят уточнить расчёт оплаты.',
      data: { disputeId: annaDispute.id, applicationId: annaInvited.id },
    },
  ];
  for (const item of notifications) {
    const existing = await prisma.notification.findFirst({
      where: { userId: item.userId, type: item.type, title: item.title },
    });
    if (!existing)
      await prisma.notification.create({ data: item as Prisma.NotificationUncheckedCreateInput });
  }
  for (const vacancy of [courier, freeVacancy])
    await prisma.favoriteVacancy.upsert({
      where: { candidateId_vacancyId: { candidateId: anna.id, vacancyId: vacancy.id } },
      update: {},
      create: { candidateId: anna.id, vacancyId: vacancy.id },
    });

  // Дополнительная компания — второстепенный пример для очереди администратора.
  const pendingVerification = await prisma.companyVerification.findFirst({
    where: { companyId: bakery.id, status: VerificationStatus.PENDING },
  });
  if (!pendingVerification) {
    await prisma.companyVerification.create({
      data: {
        companyId: bakery.id,
        status: VerificationStatus.PENDING,
        inn: '7701234567',
        ogrn: '1157746123456',
        contactName: 'Пётр Иванов',
        contactPhone: '+7 999 765-43-21',
        comment: 'Просим подтвердить компанию для публикации вакансий.',
      },
    });
  }

  // Отзывы после завершённой работы — по одному от каждой стороны.
  await prisma.review.upsert({
    where: {
      applicationId_authorId: {
        applicationId: mariaApplication.id,
        authorId: maria.userId,
      },
    },
    update: {},
    create: {
      applicationId: mariaApplication.id,
      authorId: maria.userId,
      authorRole: Role.CANDIDATE,
      targetUserId: company.ownerId,
      companyId: company.id,
      rating: 5,
      comment: 'Честные условия и выплата в день смены.',
    },
  });
  await prisma.review.upsert({
    where: {
      applicationId_authorId: {
        applicationId: mariaApplication.id,
        authorId: company.ownerId,
      },
    },
    update: {},
    create: {
      applicationId: mariaApplication.id,
      authorId: company.ownerId,
      authorRole: Role.EMPLOYER,
      targetUserId: maria.userId,
      candidateId: maria.id,
      rating: 5,
      comment: 'Пунктуальная и аккуратная сотрудница.',
    },
  });

  // Диалог по принятому отклику.
  await ensureConversation(olegApplication.id, oleg.id, company.id, oleg.userId, company.ownerId);

  // Планировщик заработка: ручная запись соискателя.
  const manualEarning = await prisma.earningsEntry.findFirst({
    where: { candidateId: anna.id, note: 'Подработка в кофейне' },
  });
  if (!manualEarning) {
    const now = new Date();
    await prisma.earningsEntry.create({
      data: {
        candidateId: anna.id,
        workDate: new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate())),
        startMinute: 18 * 60,
        endMinute: 22 * 60,
        minutes: 240,
        hourlyRateKopecks: 40_000,
        amountKopecks: 160_000,
        note: 'Подработка в кофейне',
        status: EarningsEntryStatus.RECEIVED,
      },
    });
  }

  if (manualEarning) {
    const now = new Date();
    await prisma.earningsEntry.update({
      where: { id: manualEarning.id },
      data: {
        workDate: new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate())),
      },
    });
  }
  const sunday = new Date();
  sunday.setUTCHours(0, 0, 0, 0);
  sunday.setUTCDate(sunday.getUTCDate() + ((7 - sunday.getUTCDay()) % 7));
  const plannedManual = await prisma.earningsEntry.findFirst({
    where: { candidateId: anna.id, note: 'Помощь на мероприятии' },
  });
  if (plannedManual)
    await prisma.earningsEntry.update({
      where: { id: plannedManual.id },
      data: { workDate: sunday },
    });
  else
    await prisma.earningsEntry.create({
      data: {
        candidateId: anna.id,
        workDate: sunday,
        startMinute: 12 * 60,
        endMinute: 16 * 60,
        minutes: 240,
        hourlyRateKopecks: 60_000,
        amountKopecks: 240_000,
        note: 'Помощь на мероприятии',
        status: EarningsEntryStatus.PLANNED,
      },
    });

  // Избранные вакансии Анны.
  for (const vacancy of [barista, seller]) {
    await prisma.favoriteVacancy.upsert({
      where: {
        candidateId_vacancyId: { candidateId: anna.id, vacancyId: vacancy.id },
      },
      update: {},
      create: { candidateId: anna.id, vacancyId: vacancy.id },
    });
  }

  // Одно непрочитанное уведомление для демонстрации колокольчика.
  const vacancyNotification = await prisma.notification.findFirst({
    where: { userId: anna.userId, type: NotificationType.VACANCY_MATCH },
  });
  if (!vacancyNotification) {
    await prisma.notification.create({
      data: {
        userId: anna.userId,
        type: NotificationType.VACANCY_MATCH,
        title: 'Новая вакансия по вашему графику',
        body: 'Бариста — Кофейня «Ритм», Москва',
        data: { vacancyId: barista.id },
      },
    });
  }

  // Открытый спор для демонстрации админского раздела.
  const existingDispute = await prisma.dispute.findFirst({
    where: { applicationId: olegApplication.id },
  });
  if (!existingDispute) {
    await prisma.dispute.create({
      data: {
        applicationId: olegApplication.id,
        initiatorId: oleg.userId,
        initiatorRole: Role.CANDIDATE,
        reason: 'Условия оплаты',
        description: 'В вакансии указана одна ставка, а на смене предложили другую.',
        status: DisputeStatus.OPEN,
      },
    });
  }

  const existingComplaint = await prisma.complaint.findFirst({
    where: { authorId: anna.userId, vacancyId: seller.id, reason: 'Несовпадение условий' },
  });

  if (!existingComplaint) {
    await prisma.complaint.create({
      data: {
        authorId: anna.userId,
        vacancyId: seller.id,
        reason: 'Несовпадение условий',
        comment: 'В вакансии указано рабочее время, которого нет в моём графике.',
      },
    });
  }

  for (const [email, password] of [
    ['anna@jobsmatch.ru', 'Candidate123'],
    ['hr@ritm.ru', 'Employer123'],
    ['admin@jobsmatch.ru', 'Admin12345'],
  ]) {
    const user = await prisma.user.findUniqueOrThrow({ where: { email } });
    if (!(await bcrypt.compare(password, user.passwordHash)))
      throw new Error('Не удалось проверить пароль ' + email);
  }
  console.log('Три основных аккаунта подготовлены и хеши паролей проверены:');
  console.log('  Соискатель: anna@jobsmatch.ru / Candidate123');
  console.log('  Работодатель: hr@ritm.ru / Employer123');
  console.log('  Администратор: admin@jobsmatch.ru / Admin12345');
  console.log('Теперь выполните npm run demo:check для проверки входа через работающий API.');
}

main()
  .catch((error: unknown) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
