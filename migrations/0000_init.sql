CREATE TABLE `activity_weeks` (
	`studentId` text NOT NULL,
	`week` text NOT NULL,
	PRIMARY KEY(`studentId`, `week`),
	FOREIGN KEY (`studentId`) REFERENCES `students`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE TABLE `celebrations` (
	`id` text PRIMARY KEY NOT NULL,
	`studentId` text NOT NULL,
	`topicId` text NOT NULL,
	`rating` integer NOT NULL,
	`seenAt` integer,
	FOREIGN KEY (`studentId`) REFERENCES `students`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`topicId`) REFERENCES `topics`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE TABLE `challenges` (
	`id` text PRIMARY KEY NOT NULL,
	`challenge` text NOT NULL,
	`kind` text NOT NULL,
	`expiresAt` integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE `exam_topics` (
	`examId` text NOT NULL,
	`topicId` text NOT NULL,
	PRIMARY KEY(`examId`, `topicId`),
	FOREIGN KEY (`examId`) REFERENCES `exams`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`topicId`) REFERENCES `topics`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE TABLE `exams` (
	`id` text PRIMARY KEY NOT NULL,
	`studentId` text NOT NULL,
	`subjectId` text NOT NULL,
	`date` text NOT NULL,
	FOREIGN KEY (`studentId`) REFERENCES `students`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`subjectId`) REFERENCES `subjects`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE TABLE `lesson_topics` (
	`lessonId` text NOT NULL,
	`topicId` text NOT NULL,
	PRIMARY KEY(`lessonId`, `topicId`),
	FOREIGN KEY (`lessonId`) REFERENCES `lessons`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`topicId`) REFERENCES `topics`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE TABLE `lessons` (
	`id` text PRIMARY KEY NOT NULL,
	`studentId` text NOT NULL,
	`date` text NOT NULL,
	`time` text,
	`status` text NOT NULL,
	`summary` text DEFAULT '' NOT NULL,
	`privateNotes` text DEFAULT '' NOT NULL,
	`paid` integer DEFAULT false NOT NULL,
	`createdAt` integer NOT NULL,
	FOREIGN KEY (`studentId`) REFERENCES `students`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `lessons_student` ON `lessons` (`studentId`,`date`);--> statement-breakpoint
CREATE TABLE `passkeys` (
	`id` text PRIMARY KEY NOT NULL,
	`tutorId` text NOT NULL,
	`publicKey` text NOT NULL,
	`counter` integer NOT NULL,
	`transports` text,
	`createdAt` integer NOT NULL,
	FOREIGN KEY (`tutorId`) REFERENCES `tutors`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE TABLE `recovery_codes` (
	`codeHash` text PRIMARY KEY NOT NULL,
	`tutorId` text NOT NULL,
	`usedAt` integer,
	FOREIGN KEY (`tutorId`) REFERENCES `tutors`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE TABLE `request_photos` (
	`id` text PRIMARY KEY NOT NULL,
	`requestId` text NOT NULL,
	`r2Key` text NOT NULL,
	`createdAt` integer NOT NULL,
	FOREIGN KEY (`requestId`) REFERENCES `requests`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE TABLE `requests` (
	`id` text PRIMARY KEY NOT NULL,
	`studentId` text NOT NULL,
	`subjectId` text,
	`text` text NOT NULL,
	`lessonId` text,
	`createdAt` integer NOT NULL,
	FOREIGN KEY (`studentId`) REFERENCES `students`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`subjectId`) REFERENCES `subjects`(`id`) ON UPDATE no action ON DELETE set null,
	FOREIGN KEY (`lessonId`) REFERENCES `lessons`(`id`) ON UPDATE no action ON DELETE set null
);
--> statement-breakpoint
CREATE INDEX `requests_student` ON `requests` (`studentId`);--> statement-breakpoint
CREATE TABLE `sessions` (
	`tokenHash` text PRIMARY KEY NOT NULL,
	`tutorId` text,
	`studentId` text,
	`expiresAt` integer NOT NULL,
	FOREIGN KEY (`tutorId`) REFERENCES `tutors`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`studentId`) REFERENCES `students`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE TABLE `students` (
	`id` text PRIMARY KEY NOT NULL,
	`tutorId` text NOT NULL,
	`nickname` text NOT NULL,
	`linkHash` text NOT NULL,
	`pinHash` text NOT NULL,
	`failedAttempts` integer DEFAULT 0 NOT NULL,
	`lockedUntil` integer DEFAULT 0 NOT NULL,
	`createdAt` integer NOT NULL,
	FOREIGN KEY (`tutorId`) REFERENCES `tutors`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE UNIQUE INDEX `students_linkHash_unique` ON `students` (`linkHash`);--> statement-breakpoint
CREATE TABLE `subjects` (
	`id` text PRIMARY KEY NOT NULL,
	`studentId` text NOT NULL,
	`name` text NOT NULL,
	FOREIGN KEY (`studentId`) REFERENCES `students`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE UNIQUE INDEX `subjects_unique` ON `subjects` (`studentId`,lower("name"));--> statement-breakpoint
CREATE TABLE `topics` (
	`id` text PRIMARY KEY NOT NULL,
	`studentId` text NOT NULL,
	`subjectId` text NOT NULL,
	`title` text NOT NULL,
	`tutorRating` integer,
	`studentRating` integer,
	`createdBy` text NOT NULL,
	`createdAt` integer NOT NULL,
	FOREIGN KEY (`studentId`) REFERENCES `students`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`subjectId`) REFERENCES `subjects`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE UNIQUE INDEX `topics_unique` ON `topics` (`subjectId`,lower("title"));--> statement-breakpoint
CREATE TABLE `tutors` (
	`id` text PRIMARY KEY NOT NULL,
	`createdAt` integer NOT NULL
);
