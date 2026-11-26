import { createFileRoute } from "@tanstack/react-router";
import {
  CircleIcon,
  ClockIcon,
  EllipsisVerticalIcon,
  ImageUpIcon,
} from "lucide-react";
import { format, parseISO } from "date-fns";
import { z } from "zod";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";
import { useMemo } from "react";
import { useDropzone } from "react-dropzone";
import type { SubmitHandler } from "react-hook-form";
import type {
  EntryImageContentResponse,
  EntryLinkContent,
  EntryStatusChangeContent,
  EntryTextContent,
  QuestEntryResponse,
  QuestResponse,
} from "@/lib/types/api/dto.ts";
import { useQuest } from "@/hooks/quests/use-quest.ts";
import {
  Card,
  CardAction,
  CardContent,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card.tsx";
import { Badge } from "@/components/ui/badge.tsx";
import { Button } from "@/components/ui/button.tsx";
import { Separator } from "@/components/ui/separator.tsx";
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@/components/ui/tabs.tsx";
import {
  Field,
  FieldError,
  FieldGroup,
  FieldSeparator,
} from "@/components/ui/field.tsx";
import { Input } from "@/components/ui/input.tsx";
import { Textarea } from "@/components/ui/textarea.tsx";
import { useCreateQuestEntry } from "@/hooks/quests/use-create-quest-entry.ts";
import { useQuestEntries } from "@/hooks/quests/use-quest-entries.ts";
import { useImageUpload } from "@/hooks/media/use-image-upload.ts";

// TODO consider using loaders for this
export const Route = createFileRoute("/_app/_authenticated/quests/$questId")({
  component: RouteComponent,
});

// TODO check convention for naming the main component in routes
// TODO Quest details page should have a different view that depends on status (completed quests should display chronologically and and open quests should show the freshest entries first)

function RouteComponent() {
  const { questId } = Route.useParams();
  const { data: quest, isPending, isError } = useQuest(questId);

  // TODO loading animation or skeleton
  if (isPending) {
    return <div>Loading...</div>;
  }

  // TODO add not found or error page??
  if (isError) {
    return <div>Error UI</div>;
  }

  return (
    <div className="flex flex-col items-center justify-center pt-5">
      {/* <ReturnQuestLog />*/}
      <QuestBanner quest={quest} />
      <div className="w-full max-w-5xl px-4 py-6 sm:px-6 lg:px-8">
        <Separator />
      </div>
      <NewEntry questId={questId} />
      <QuestEntries questId={questId} />
    </div>
  );
}

// const ReturnQuestLog = () => {
//   return (
//     <div className="mx-auto w-full max-w-5xl space-y-4 px-4 py-6 text-left sm:px-6 lg:px-8">
//       <Button variant="link" asChild>
//         <Link to={"/quests"}>
//           <ArrowLeftIcon />
//           Back to Board
//         </Link>
//       </Button>
//     </div>
//   );
// };

// TODO make this into a proper banner
const QuestBanner = ({ quest }: { quest: QuestResponse }) => {
  return (
    <section className="w-full max-w-5xl">
      <div className="w-full space-y-4 px-4 text-left sm:px-6 lg:px-8">
        <div className="flex gap-2">
          <Badge className="" variant="secondary">
            <CircleIcon fill="currentColor" />
            In Progress
          </Badge>
          <span className="flex items-center gap-1 text-sm">
            <ClockIcon size="13" />
            Started {format(parseISO(quest.createdAt), "d MMM, yyyy")}
          </span>
        </div>
        <div className="flex justify-between">
          <div className="flex flex-col gap-2">
            <span className="text-4xl">{quest.title}</span>
            <span className="text-muted-foreground">{quest.description}</span>
          </div>
          <div className="">
            <Card className="">
              <CardContent className="">
                <div className="flex min-h-full justify-evenly gap-2 text-sm md:gap-4">
                  <div className="flex flex-col items-center gap-1 px-4">
                    <span className="text-muted-foreground text-xs">
                      Entries
                    </span>
                    <span className="text-lg font-medium">23</span>
                  </div>
                  <Separator
                    orientation="vertical"
                    className="data-[orientation=vertical]:h-auto"
                  />
                  <div className="flex flex-col items-center gap-1 px-4">
                    <span className="text-muted-foreground text-xs">Other</span>
                    <span className="text-lg font-medium">67</span>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      </div>
    </section>
  );
};

const MAX_SIZE = 5 * 1024 * 1024; // 5MB TODO sync with backend and move it to some shared place in the frontend, create quest a similar constant

// TODO this needs to be divided up so much
const NewEntry = ({ questId }: { questId: string }) => {
  const { mutate } = useCreateQuestEntry();
  const imageUpload = useImageUpload();
  const imageId = imageUpload.data ?? null;

  // TODO improve the experience of uploading images, with previews, loading states, and error handling
  // TODO rename this
  const {
    acceptedFiles: renameThis,
    getRootProps,
    getInputProps,
  } = useDropzone({
    multiple: false,
    // accept: { "image/jpeg": [], "image/png": [] },
    maxSize: MAX_SIZE,
    onDrop: (acceptedFiles, fileRejections) => {
      if (fileRejections.length > 0) {
        // TODO handle file rejection
        return;
      }
      const selectedFile = acceptedFiles[0];
      imageUpload.mutate(selectedFile);
    },
  });

  const files = renameThis.map((file) => (
    <li key={file.path}>
      {file.path} - {file.size} bytes
    </li>
  ));

  // TODO check on these constraints
  const formSchemaText = z.object({
    title: z
      .string()
      .min(1, "Title must be at least 1 character.")
      .max(32, "Title must be at most 32 characters."),
    description: z
      .string()
      .max(100, "Description name must be at most 100 characters."),
  });

  const formText = useForm<z.infer<typeof formSchemaText>>({
    resolver: zodResolver(formSchemaText),
    defaultValues: {
      title: "",
      description: "",
    },
  });

  const onSubmitText: SubmitHandler<z.infer<typeof formSchemaText>> = (
    data,
  ) => {
    mutate(
      {
        createQuestEntryDto: {
          type: "TEXT",
          content: data,
        },
        questId,
      },
      {
        onSuccess: () => {
          toast.success("Entry has been created.");
          // TODO update screen some animation or something when loading the new entry (maybe fade in or scroll)
        },
        onError: () => {
          toast.error("Failed to create quest entry.");
        },
      },
    );
  };

  // TODO check on these constraints
  const formSchemaImage = z.object({
    title: z
      .string()
      .min(1, "Title must be at least 1 character.")
      .max(32, "Title must be at most 32 characters."),
    description: z
      .string()
      .max(100, "Description name must be at most 100 characters."),
  });

  const formImage = useForm<z.infer<typeof formSchemaImage>>({
    resolver: zodResolver(formSchemaText),
    defaultValues: {
      title: "",
      description: "",
    },
  });

  const onSubmitImage: SubmitHandler<z.infer<typeof formSchemaText>> = (
    data,
  ) => {
    if (!imageId) {
      // TODO MUST have image, show some error
      return;
    }

    mutate(
      {
        createQuestEntryDto: {
          type: "IMAGE",
          content: { ...data, imageKey: imageId },
        },
        questId,
      },
      {
        onSuccess: () => {
          toast.success("Entry has been created.");
          // TODO update screen some animation or something when loading the new entry (maybe fade in or scroll)
        },
        onError: () => {
          toast.error("Failed to create quest entry.");
        },
      },
    );
  };

  // TODO check if all form ids are proper
  return (
    <section className="w-full max-w-5xl">
      <div className="mx-auto space-y-4 px-4 text-left sm:px-6 lg:px-8">
        <div className="mt-6 mb-20 w-full">
          {/* TODO add proper tab support for all types of entry */}
          <Tabs defaultValue="text" className="">
            <TabsList variant="line">
              <TabsTrigger value="text">Text</TabsTrigger>
              <TabsTrigger value="image">Image</TabsTrigger>
              <TabsTrigger value="url">Link</TabsTrigger>
            </TabsList>
            <TabsContent value={"text"}>
              <Card className="w-full rounded-tl-none border-2 border-dashed bg-transparent">
                <form
                  id="form-new-entry-text"
                  onSubmit={formText.handleSubmit(onSubmitText)}
                >
                  <CardContent className="">
                    <FieldGroup>
                      <Controller
                        name="title"
                        control={formText.control}
                        render={({ field, fieldState }) => (
                          <Field data-invalid={fieldState.invalid}>
                            <Input
                              {...field}
                              id="form-new-entry-text-title"
                              placeholder="Title this entry..."
                              aria-invalid={fieldState.invalid}
                              required
                            />
                            {fieldState.invalid && (
                              <FieldError errors={[fieldState.error]} />
                            )}
                          </Field>
                        )}
                      />
                      <Controller
                        name="description"
                        control={formText.control}
                        render={({ field, fieldState }) => (
                          <Field data-invalid={fieldState.invalid}>
                            <Textarea
                              {...field}
                              id="form-new-entry-text-description"
                              placeholder="Record the day's event..."
                              rows={6}
                              className="min-h-24 resize-none"
                              aria-invalid={fieldState.invalid}
                            />
                            {fieldState.invalid && (
                              <FieldError errors={[fieldState.error]} />
                            )}
                          </Field>
                        )}
                      />
                    </FieldGroup>
                  </CardContent>
                  <div className="my-6 px-8">
                    <Separator />
                  </div>
                  <CardFooter className="justify-end">
                    <Button
                      variant="default"
                      size="sm"
                      className=""
                      type="submit"
                      form="form-new-entry-text"
                    >
                      Inscribe Entry
                    </Button>
                  </CardFooter>
                </form>
              </Card>
            </TabsContent>

            {/* TODO gotta divide all this up into smaller components properly*/}
            <TabsContent value={"image"}>
              <Card className="w-full rounded-tl-none border-2 border-dashed bg-transparent">
                <form
                  id="form-new-entry-image"
                  onSubmit={formImage.handleSubmit(onSubmitImage)}
                >
                  <CardContent className="">
                    <FieldGroup>
                      <Controller
                        name="title"
                        control={formImage.control}
                        render={({ field, fieldState }) => (
                          <Field data-invalid={fieldState.invalid}>
                            <Input
                              {...field}
                              id="form-new-entry-image-title"
                              placeholder="Title this image..."
                              aria-invalid={fieldState.invalid}
                              required
                            />
                            {fieldState.invalid && (
                              <FieldError errors={[fieldState.error]} />
                            )}
                          </Field>
                        )}
                      />
                      <FieldSeparator />
                      <section className="container rounded-xl border-2 border-dashed">
                        <div
                          {...getRootProps({ className: "dropzone" })}
                          className="cursor-pointer p-8"
                        >
                          <input {...getInputProps()} />
                          <div className="flex flex-col items-center justify-center gap-2">
                            <ImageUpIcon />
                            <p className="text-sm">
                              Drag or click to select image
                            </p>
                          </div>
                        </div>
                      </section>
                      <aside>
                        <h4>Files</h4>
                        <ul>{files}</ul>
                      </aside>
                      <FieldSeparator />
                      <Controller
                        name="description"
                        control={formImage.control}
                        render={({ field, fieldState }) => (
                          <Field data-invalid={fieldState.invalid}>
                            <Textarea
                              {...field}
                              id="form-new-entry-image-description"
                              placeholder="Describe this image..."
                              rows={6}
                              className="min-h-24 resize-none"
                              aria-invalid={fieldState.invalid}
                            />
                            {fieldState.invalid && (
                              <FieldError errors={[fieldState.error]} />
                            )}
                          </Field>
                        )}
                      />
                    </FieldGroup>
                  </CardContent>
                  <div className="my-6 px-8">
                    <Separator />
                  </div>
                  <CardFooter className="justify-end">
                    <Button
                      variant="default"
                      size="sm"
                      className=""
                      type="submit"
                      form="form-new-entry-image"
                    >
                      Inscribe Entry
                    </Button>
                  </CardFooter>
                </form>
              </Card>
            </TabsContent>
          </Tabs>
        </div>
      </div>
    </section>
  );
};

const QuestEntries = ({ questId }: { questId: string }) => {
  const {
    data,
    isPending,
    isError,
    fetchNextPage,
    hasNextPage,
    isFetchingNextPage,
  } = useQuestEntries(questId);

  const entries = useMemo(
    () => data?.pages.flatMap((page) => page.items) ?? [],
    [data?.pages],
  );

  // TODO loading animation or skeleton
  if (isPending) {
    return <div>Loading</div>;
  }

  // TODO Error state
  if (isError) {
    return <div>Error state</div>;
  }

  if (entries.length === 0) {
    return <div>No entries yet</div>;
  }

  // const entries = [
  //   {
  //     type: "TEXT",
  //     content: {
  //       title: "Arrival",
  //       text: "I finally arrived at the destination",
  //     },
  //     created_at: "26 Oct",
  //   },
  //   {
  //     type: "IMAGE",
  //     content: {
  //       image_url: "/elden_ring.png",
  //     },
  //     created_at: "28 Oct",
  //   },
  //   {
  //     type: "URL",
  //     content: {
  //       url: "https://github.com",
  //     },
  //     created_at: "29 Oct",
  //   },
  // ];

  return (
    <section className="w-full max-w-5xl">
      <div className="mx-auto space-y-4 px-4 text-left sm:px-6 lg:px-8">
        <div className="w-full space-y-4">
          {entries.map((entry) => (
            <div key={entry.id} className="flex items-start gap-12">
              <CircleIcon size={15} />
              <QuestEntry entry={entry} />
            </div>
          ))}
        </div>
      </div>
      {hasNextPage && (
        <div>
          <Button onClick={() => fetchNextPage()} disabled={isFetchingNextPage}>
            {isFetchingNextPage ? "Loading..." : "Load more"}
          </Button>
        </div>
      )}
    </section>
  );
};

// TODO maybe can use props with children instead here
const QuestEntry = ({ entry }: { entry: QuestEntryResponse }) => {
  // TODO review how to do this "multiple possible component" setup maybe in a better way than a switch
  const entryComponent = (() => {
    switch (entry.type) {
      case "TEXT":
        return <QuestEntryText content={entry.content} />;
      case "IMAGE":
        return <QuestEntryImage content={entry.content} />;
      case "LINK":
        return <QuestEntryLink content={entry.content} />;
      case "STATUS_CHANGE":
        return <QuestEntryStatusChange content={entry.content} />;
    }
  })();

  return (
    <Card className="w-full gap-0">
      <CardHeader className="w-full">
        <CardTitle className="text-sm">
          {format(parseISO(entry.createdAt), "d MMM, yyyy")}
        </CardTitle>
        <CardAction>
          <Button size="sm" variant="ghost">
            <EllipsisVerticalIcon />
          </Button>
        </CardAction>
      </CardHeader>
      <CardContent className="">{entryComponent}</CardContent>
    </Card>
  );
};

const QuestEntryText = ({ content }: { content: EntryTextContent }) => {
  return (
    <>
      <p className="text-2xl">{content.title}</p>
      <p className="text-muted-foreground">{content.description}</p>
    </>
  );
};

const QuestEntryImage = ({
  content,
}: {
  content: EntryImageContentResponse;
}) => {
  return (
    <>
      <p className="text-2xl">{content.title}</p>
      <img
        src={content.imageUrl}
        alt="User picture"
        className="w-full object-cover object-center"
      />
      <p className="text-muted-foreground">{content.description}</p>
    </>
  );
};

const QuestEntryLink = ({ content }: { content: EntryLinkContent }) => {
  return (
    <>
      <a href={content.url} target="_blank">
        {content.url}
      </a>
    </>
  );
};

const QuestEntryStatusChange = ({
  content,
}: {
  content: EntryStatusChangeContent;
}) => {
  return (
    <>
      <p className="text-2xl">{content.oldStatus}</p>
      <p className="text-muted-foreground">{content.newStatus}</p>
    </>
  );
};
