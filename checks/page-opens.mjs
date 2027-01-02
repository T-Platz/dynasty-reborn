// The built game starts in both modes of the bench, without any problem.
export default async function (open) {
  await Promise.all(["app", "safari"].map(async mode => {
    const { page } = await open({ mode });
    await page.waitForSelector("canvas");
    await page.waitForLoadState("networkidle");
  }));
}
